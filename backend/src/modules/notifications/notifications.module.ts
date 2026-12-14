import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/schemas/user.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { PushSubscription } from './schemas/push-subscription.schema';
import { TaskNotificationHistory } from './schemas/task-notification-history.schema';
import { Client } from '../clients/schemas/client.schema';
import { LongTask } from '../tasks/schemas/long-task.schema';
import { RedRecMonthlyTask } from '../tasks/schemas/redrec-monthly-task.schema';
import { Task } from '../tasks/schemas/task.schema';
import { AuthModule } from '../auth/auth.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { TaskNotificationsGateway } from './task-notifications.gateway';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      PushSubscription,
      TaskNotificationHistory,
      User,
      Employee,
      Client,
      Task,
      LongTask,
      RedRecMonthlyTask,
    ]),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, TaskNotificationsGateway],
  exports: [NotificationsService],
})
export class NotificationsModule {}
