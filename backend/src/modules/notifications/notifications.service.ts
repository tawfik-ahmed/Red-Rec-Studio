import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as webpush from 'web-push';
import { Repository } from 'typeorm';
import { User } from '../auth/schemas/user.schema';
import { Employee } from '../employees/schemas/employee.schema';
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
    });
    return notifications.map((notification) => ({
      taskId: notification.task_id,
      title: notification.task_title,
      month: notification.task_month,
      assignedAt: notification.assigned_at,
      id: `${notification.task_id}-${notification.assigned_at}`,
      read: true,
    }));
  }

  async sendTestNotification(userId: string) {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Web Push is not configured on the server.',
      );
    }
    return this.sendToUser(userId, {
      title: 'RedRec Notification Test',
      body: 'Push notifications are working.',
      tag: 'redrec-test',
    });
  }

  async sendTaskAssigned(
    employeeId: number,
    task: { id: number; title: string; month: string },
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
      if (!user) return;

      const payload: TaskAssignedPayload = {
        taskId: task.id,
        title: task.title,
        month: task.month,
        assignedAt: new Date().toISOString(),
      };

      await this.taskNotificationHistoryRepository.upsert(
        {
          user_id: user.id,
          task_id: task.id,
          task_title: task.title,
          task_month: task.month,
          assigned_at: payload.assignedAt,
        },
        ['user_id', 'task_id'],
      );
      this.taskNotificationsGateway.emitTaskAssigned(String(user.id), payload);

      await this.sendToUser(String(user.id), {
        title: 'RedRec — New Task Assigned',
        body: `You have been assigned a new task: ${task.title}`,
        tag: `task-assigned-${task.id}`,
        data: {
          taskId: task.id,
          url: `/tasks?task=${task.id}`,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Unable to send task assignment notification: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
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
