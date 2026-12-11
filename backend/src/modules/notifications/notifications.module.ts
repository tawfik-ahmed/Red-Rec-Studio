import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { User, UserSchema } from '../auth/models/user.schema';
import {
  Employee,
  EmployeeSchema,
} from '../employees/models/employee.schema';
import {
  PushSubscription,
  PushSubscriptionSchema,
} from './models/push-subscription.schema';
import {
  TaskNotificationHistory,
  TaskNotificationHistorySchema,
} from './models/task-notification-history.schema';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { TaskNotificationsGateway } from './task-notifications.gateway';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: PushSubscription.name, schema: PushSubscriptionSchema },
      {
        name: TaskNotificationHistory.name,
        schema: TaskNotificationHistorySchema,
      },
      { name: User.name, schema: UserSchema },
      { name: Employee.name, schema: EmployeeSchema },
    ]),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, TaskNotificationsGateway],
  exports: [NotificationsService],
})
export class NotificationsModule {}
