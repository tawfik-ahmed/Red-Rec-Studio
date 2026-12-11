import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as webpush from 'web-push';
import {
  Employee,
  EmployeeDocument,
} from '../employees/models/employee.schema';
import { User, UserDocument } from '../auth/models/user.schema';
import {
  RegisterPushSubscriptionDto,
} from './dto/push-subscription.dto';
import {
  PushSubscription,
  PushSubscriptionDocument,
} from './models/push-subscription.schema';
import {
  TaskNotificationHistory,
  TaskNotificationHistoryDocument,
} from './models/task-notification-history.schema';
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

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly configured: boolean;
  private readonly publicKey: string;

  constructor(
    @InjectModel(PushSubscription.name)
    private readonly subscriptionModel: Model<PushSubscriptionDocument>,
    @InjectModel(TaskNotificationHistory.name)
    private readonly taskNotificationHistoryModel:
      Model<TaskNotificationHistoryDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    private readonly configService: ConfigService,
    private readonly taskNotificationsGateway: TaskNotificationsGateway,
  ) {
    this.publicKey = this.configService.get<string>(
      'WEB_PUSH_VAPID_PUBLIC_KEY',
    ) || '';
    const privateKey =
      this.configService.get<string>('WEB_PUSH_VAPID_PRIVATE_KEY') || '';
    const subject =
      this.configService.get<string>('WEB_PUSH_VAPID_SUBJECT') || '';

    this.configured = Boolean(this.publicKey && privateKey && subject);
    if (this.configured) {
      webpush.setVapidDetails(subject, this.publicKey, privateKey);
    } else {
      if (
        this.configService.get<string>('NODE_ENV') === 'production'
      ) {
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
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('User not found.');
    }
    const userObjectId = new Types.ObjectId(userId);
    if (!(await this.userModel.exists({ _id: userObjectId }))) {
      throw new NotFoundException('User not found.');
    }

    await this.subscriptionModel.updateOne(
      { endpoint: input.endpoint },
      {
        $set: {
          user: userObjectId,
          expiration_time: input.expirationTime ?? null,
          keys: {
            p256dh: input.keys.p256dh,
            auth: input.keys.auth,
          },
          user_agent: userAgent,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
    return { ok: true };
  }

  async removeSubscription(
    userId: string,
    endpoint: string,
  ): Promise<{ ok: true }> {
    await this.subscriptionModel.deleteOne({
      endpoint,
      user: new Types.ObjectId(userId),
    });
    return { ok: true };
  }

  async listSubscriptions(userId: string) {
    const subscriptions = await this.subscriptionModel
      .find({ user: new Types.ObjectId(userId) })
      .select('_id created_at updated_at user_agent')
      .sort({ updated_at: -1 })
      .lean();
    return {
      subscriptions: subscriptions.map((subscription) => ({
        id: String(subscription._id),
        created_at: subscription.created_at,
        updated_at: subscription.updated_at,
        user_agent: subscription.user_agent,
      })),
    };
  }

  async listTaskNotifications(userId: string) {
    const notifications = await this.taskNotificationHistoryModel
      .find({ user: new Types.ObjectId(userId) })
      .sort({ assigned_at: -1 })
      .lean();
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
      const employee = await this.employeeModel
        .findOne({ id: employeeId })
        .select('_id')
        .lean();
      if (!employee) return;

      const user = await this.userModel
        .findOne({ employee: employee._id })
        .select('_id')
        .lean();
      if (!user) return;

      const payload: TaskAssignedPayload = {
        taskId: task.id,
        title: task.title,
        month: task.month,
        assignedAt: new Date().toISOString(),
      };

      await this.taskNotificationHistoryModel.updateOne(
        {
          user: user._id,
          task_id: task.id,
        },
        {
          $set: {
            task_title: task.title,
            task_month: task.month,
            assigned_at: payload.assignedAt,
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
      this.taskNotificationsGateway.emitTaskAssigned(
        String(user._id),
        payload,
      );

      await this.sendToUser(String(user._id), {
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

    const subscriptions = await this.subscriptionModel
      .find({ user: new Types.ObjectId(userId) })
      .lean();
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
          await this.subscriptionModel.deleteOne({
            _id: subscription._id,
          });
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
