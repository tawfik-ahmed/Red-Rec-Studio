import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as webpush from 'web-push';
import { In, Repository } from 'typeorm';
import { Client } from '../clients/schemas/client.schema';
import { User } from '../auth/schemas/user.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { LongTask } from '../tasks/schemas/long-task.schema';
import { RedRecMonthlyTask } from '../tasks/schemas/redrec-monthly-task.schema';
import { Task } from '../tasks/schemas/task.schema';
import { calculateRedRecMonthlyTaskProgress } from '../tasks/redrec-monthly-task-progress';
import { PushSubscription } from './schemas/push-subscription.schema';
import { TaskNotificationHistory } from './schemas/task-notification-history.schema';
import { RegisterPushSubscriptionDto } from './dto/push-subscription.dto';
import {
  TaskAssignedPayload,
  TaskNotificationsGateway,
} from './task-notifications.gateway';

interface NotificationPayload {
  title: string;
  body: string;
  tag?: string;
  data?: {
    taskId?: number;
    taskType?: TaskAssignedPayload['taskType'];
    url?: string;
  };
}

function parseUserId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly configured: boolean;
  private readonly publicKey: string;

  constructor(
    @InjectRepository(PushSubscription)
    private readonly subscriptionRepository: Repository<PushSubscription>,
    @InjectRepository(TaskNotificationHistory)
    private readonly taskNotificationHistoryRepository: Repository<TaskNotificationHistory>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(Client)
    private readonly clientRepository: Repository<Client>,
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    @InjectRepository(LongTask)
    private readonly longTaskRepository: Repository<LongTask>,
    @InjectRepository(RedRecMonthlyTask)
    private readonly redRecMonthlyTaskRepository: Repository<RedRecMonthlyTask>,
    private readonly configService: ConfigService,
    private readonly taskNotificationsGateway: TaskNotificationsGateway,
  ) {
    this.publicKey =
      this.configService.get<string>('WEB_PUSH_VAPID_PUBLIC_KEY') || '';
    const privateKey =
      this.configService.get<string>('WEB_PUSH_VAPID_PRIVATE_KEY') || '';
    const subject =
      this.configService.get<string>('WEB_PUSH_VAPID_SUBJECT') || '';

    this.configured = Boolean(this.publicKey && privateKey && subject);
    if (this.configured) {
      webpush.setVapidDetails(subject, this.publicKey, privateKey);
    } else {
      if (this.configService.get<string>('NODE_ENV') === 'production') {
        throw new Error(
          'WEB_PUSH_VAPID_PUBLIC_KEY, WEB_PUSH_VAPID_PRIVATE_KEY, and WEB_PUSH_VAPID_SUBJECT are required in production.',
        );
      }
      this.logger.warn(
        'Web Push is disabled because VAPID environment variables are incomplete.',
      );
    }
  }

  getPublicKey(): string {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Web Push is not configured on the server.',
      );
    }
    return this.publicKey;
  }

  async registerSubscription(
    userId: string,
    input: RegisterPushSubscriptionDto,
    userAgent = '',
  ): Promise<{ ok: true }> {
    const id = parseUserId(userId);
    if (!id || !(await this.userRepository.existsBy({ id }))) {
      throw new NotFoundException('User not found.');
    }

    const subscription = await this.subscriptionRepository.findOneBy({
      endpoint: input.endpoint,
    });
    const values = {
      user_id: id,
      endpoint: input.endpoint,
      expiration_time: input.expirationTime ?? null,
      keys: {
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
      },
      user_agent: userAgent,
    };
    await this.subscriptionRepository.save(
      subscription
        ? Object.assign(subscription, values)
        : this.subscriptionRepository.create(values),
    );
    return { ok: true };
  }

  async removeSubscription(
    userId: string,
    endpoint: string,
  ): Promise<{ ok: true }> {
    const id = parseUserId(userId);
    if (id) {
      await this.subscriptionRepository.delete({
        endpoint,
        user_id: id,
      });
    }
    return { ok: true };
  }

  async listSubscriptions(userId: string) {
    const id = parseUserId(userId);
    if (!id) throw new NotFoundException('User not found.');
    const subscriptions = await this.subscriptionRepository.find({
      where: { user_id: id },
      select: {
        id: true,
        created_at: true,
        updated_at: true,
        user_agent: true,
      },
      order: { updated_at: 'DESC' },
    });
    return {
      subscriptions: subscriptions.map((subscription) => ({
        id: String(subscription.id),
        created_at: subscription.created_at,
        updated_at: subscription.updated_at,
        user_agent: subscription.user_agent,
      })),
    };
  }

  async listTaskNotifications(userId: string) {
    const id = parseUserId(userId);
    if (!id) throw new NotFoundException('User not found.');
    const notifications = await this.taskNotificationHistoryRepository.find({
      where: { user_id: id },
      order: { assigned_at: 'DESC' },
      take: 50,
    });
    if (!notifications.length) return [];

    const months = [...new Set(notifications.map((item) => item.task_month))];
    const redRecIds = notifications
      .filter((item) => item.task_type === 'redrec')
      .map((item) => item.task_id);
    const [tasks, longTasks, goals, clients] = await Promise.all([
      this.taskRepository.findBy({ month: In(months) }),
      this.longTaskRepository.findBy({ month: In(months) }),
      redRecIds.length
        ? this.redRecMonthlyTaskRepository.findBy({ id: In(redRecIds) })
        : Promise.resolve([]),
      redRecIds.length
        ? this.clientRepository.findBy({ status: 'active' })
        : Promise.resolve([]),
    ]);
    const tasksById = new Map(tasks.map((task) => [task.id, task]));
    const longTasksById = new Map(longTasks.map((task) => [task.id, task]));
    const goalDoneById = new Map(
      goals.map((goal) => {
        const progress = calculateRedRecMonthlyTaskProgress(
          goal,
          tasks,
          longTasks,
          clients,
        );
        return [
          goal.id,
          progress.target_count > 0 &&
            progress.completed_count >= progress.target_count,
        ];
      }),
    );
    return notifications.map((notification) => {
      const weeklyTask = tasksById.get(notification.task_id);
      const monthlyTask = longTasksById.get(notification.task_id);
      const isDone =
        notification.task_type === 'monthly'
          ? Boolean(
              monthlyTask &&
                Number(monthlyTask.completed_count || 0) >=
                  Number(monthlyTask.target_count || 0),
            )
          : notification.task_type === 'redrec'
            ? Boolean(goalDoneById.get(notification.task_id))
            : weeklyTask?.status === 'delivered';
      return {
        taskId: notification.task_id,
        taskType: notification.task_type,
        title: notification.task_title,
        month: notification.task_month,
        assignedAt: notification.assigned_at,
        id: `${notification.task_id}-${notification.assigned_at}`,
        read: Boolean(notification.is_read),
        isDone,
      };
    });
  }

  async markTaskNotificationRead(
      userId: string,
      taskId: number,
      taskType: TaskAssignedPayload['taskType'],
  ): Promise<{ ok: true }> {
      const user = parseUserId(userId);
      if (!user) throw new NotFoundException('User not found.');
      const notification = await this.taskNotificationHistoryRepository.findOneBy({
        user_id: user,
        task_id: taskId,
        task_type: taskType,
      });
      if (!notification) {
        throw new NotFoundException('Task notification not found.');
      }
      await this.taskNotificationHistoryRepository.update(
        { id: notification.id },
        { is_read: 1 },
      );
      return { ok: true };
  }

  async markAllTaskNotificationsRead(
    userId: string,
  ): Promise<{ ok: true }> {
    const user = parseUserId(userId);
    if (!user) throw new NotFoundException('User not found.');
    await this.taskNotificationHistoryRepository.update(
      { user_id: user, is_read: 0 },
      { is_read: 1 },
    );
    return { ok: true };
  }

  async sendTestNotification(userId: string) {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Web Push is not configured on the server.',
      );
    }
    return this.sendToUser(userId, {
      title: 'ريد ريك ستوديوز',
      body: 'الإشعارات تعمل بنجاح على هذا الجهاز.',
      tag: 'redrec-test',
    });
  }

  async sendTaskAssigned(
    employeeId: number,
    task: {
      id: number;
      title: string;
      month: string;
      taskType?: TaskAssignedPayload['taskType'];
      isDone?: boolean;
    },
  ): Promise<void> {
    try {
      const employee = await this.employeeRepository.findOne({
        where: { id: employeeId },
        select: { id: true },
      });
      if (!employee) return;

      const user = await this.userRepository.findOneBy({
        employee_id: employee.id,
      });
      if (!user?.isActive) return;

      await this.publishTaskAssigned(user.id, task);
    } catch (error) {
      this.logger.warn(
        `Unable to send task assignment notification: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  async sendRedRecGoalAssigned(task: {
    id: number;
    title: string;
    month: string;
  }): Promise<void> {
    try {
      const users = await this.userRepository.find({
        where: { isActive: true },
        relations: { employee: true },
      });
      for (const user of users) {
        if (user.employee?.status !== 'active') continue;
        await this.publishTaskAssigned(user.id, {
          ...task,
          taskType: 'redrec',
        });
      }
    } catch (error) {
      this.logger.warn(
        `Unable to send Red-Rec goal notification: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  private async publishTaskAssigned(
    userId: number,
    task: {
      id: number;
      title: string;
      month: string;
      taskType?: TaskAssignedPayload['taskType'];
      isDone?: boolean;
    },
  ): Promise<void> {
    const taskType = task.taskType || 'weekly';
    const payload: TaskAssignedPayload = {
      taskId: task.id,
      taskType,
      title: task.title,
      month: task.month,
      assignedAt: new Date().toISOString(),
      isDone: task.isDone || false,
    };
    const tab =
      taskType === 'monthly'
        ? 'monthly'
        : taskType === 'redrec'
          ? 'redrec'
          : '';
    const isDailyTask =
      taskType === 'weekly' ||
      taskType === 'single' ||
      taskType === 'extra';
    const notificationParams =
      `notificationTaskId=${task.id}&notificationTaskType=${taskType}`;
    const url =
      isDailyTask
        ? `/my-tasks?task=${task.id}&${notificationParams}`
        : `/tasks?type=${tab}&task=${task.id}&month=${encodeURIComponent(
            task.month,
          )}&${notificationParams}`;
    const notificationTitle =
      taskType === 'redrec'
        ? 'هدف شهري جديد من RedRec'
        : taskType === 'monthly'
          ? 'مهمة شهرية جديدة من RedRec'
          : taskType === 'single'
            ? 'مهمة لمرة واحدة جديدة من RedRec'
            : taskType === 'extra'
              ? 'مهمة إضافية جديدة من RedRec'
              : 'مهمة أسبوعية جديدة من RedRec';
    const notificationBody =
      taskType === 'redrec'
        ? `تمت إضافة هدف شهري جديد: ${task.title}`
        : taskType === 'monthly'
          ? `تم إسناد مهمة شهرية إليك: ${task.title}`
          : taskType === 'single'
            ? `تم إسناد مهمة لمرة واحدة إليك: ${task.title}`
            : taskType === 'extra'
              ? `تم إسناد مهمة إضافية إليك: ${task.title}`
              : `تم إسناد مهمة أسبوعية إليك: ${task.title}`;

    await this.taskNotificationHistoryRepository.upsert(
      {
        user_id: userId,
        task_id: task.id,
        task_type: taskType,
        task_title: task.title,
        task_month: task.month,
        assigned_at: payload.assignedAt,
        is_read: 0,
      },
      ['user_id', 'task_type', 'task_id'],
    );
    this.taskNotificationsGateway.emitTaskAssigned(String(userId), payload);
    await this.sendToUser(String(userId), {
      title: notificationTitle,
      body: notificationBody,
      tag: `task-assigned-${taskType}-${task.id}`,
      data: {
        taskId: task.id,
        taskType,
        url,
      },
    });
  }

  private async sendToUser(
    userId: string,
    payload: NotificationPayload,
  ): Promise<{ sent: number; failed: number }> {
    if (!this.configured) return { sent: 0, failed: 0 };
    const id = parseUserId(userId);
    if (!id) throw new NotFoundException('User not found.');

    const subscriptions = await this.subscriptionRepository.findBy({
      user_id: id,
    });
    let sent = 0;
    let failed = 0;

    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.keys.p256dh,
              auth: subscription.keys.auth,
            },
          },
          JSON.stringify(payload),
          { TTL: 60 * 60 },
        );
        sent += 1;
      } catch (error) {
        failed += 1;
        const statusCode =
          typeof error === 'object' &&
          error !== null &&
          'statusCode' in error &&
          typeof error.statusCode === 'number'
            ? error.statusCode
            : null;
        if (statusCode === 404 || statusCode === 410) {
          await this.subscriptionRepository.delete({ id: subscription.id });
        } else {
          this.logger.warn(
            `Web Push delivery failed: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          );
        }
      }
    }

    return { sent, failed };
  }
}
