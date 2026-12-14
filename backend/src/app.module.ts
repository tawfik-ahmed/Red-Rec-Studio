import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { User } from './modules/auth/schemas/user.schema';
import { Client } from './modules/clients/schemas/client.schema';
import { ClientMonthlyProgress } from './modules/clients/schemas/client-monthly-progress.schema';
import { ClientPayment } from './modules/clients/schemas/client-payment.schema';
import { Employee } from './modules/employees/schemas/employee.schema';
import {
  EmployeeSalaryInstallment,
  EmployeeSalaryRecord,
} from './modules/employees/schemas/employee-salary-record.schema';
import { PushSubscription } from './modules/notifications/schemas/push-subscription.schema';
import { TaskNotificationHistory } from './modules/notifications/schemas/task-notification-history.schema';
import { Setting } from './modules/settings/schemas/setting.schema';
import { WorkCategory } from './modules/settings/schemas/work-category.schema';
import { TargetClient } from './modules/target-clients/schemas/target-client.schema';
import { LongTask } from './modules/tasks/schemas/long-task.schema';
import { RedRecMonthlyTask } from './modules/tasks/schemas/redrec-monthly-task.schema';
import { Task } from './modules/tasks/schemas/task.schema';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { AuthModule } from './modules/auth/auth.module';
import { TargetClientsModule } from './modules/target-clients/target-clients.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get<string>('NODE_ENV') === 'production';
        const port = Number(config.get<string>('DATABASE_PORT') || 3306);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new Error('DATABASE_PORT must be a valid TCP port.');
        }
        const host = config.get<string>('DATABASE_HOST');
        return {
          type: 'mysql' as const,
          host,
          port,
          username: config.get<string>('DATABASE_USERNAME'),
          password: config.get<string>('DATABASE_PASSWORD'),
          database: config.get<string>('DATABASE_NAME'),
          ssl: isProduction ? { rejectUnauthorized: true } : undefined,
          extra:
            !isProduction && ['localhost', '127.0.0.1', '::1'].includes(host || '')
              ? { allowPublicKeyRetrieval: true }
              : undefined,
          autoLoadEntities: true,
          entities: [
            User,
            Employee,
            Client,
            ClientMonthlyProgress,
            ClientPayment,
            EmployeeSalaryRecord,
            EmployeeSalaryInstallment,
            Task,
            LongTask,
            RedRecMonthlyTask,
            TargetClient,
            Setting,
            WorkCategory,
            PushSubscription,
            TaskNotificationHistory,
          ],
          namingStrategy: new SnakeNamingStrategy(),
          synchronize: false,
          dropSchema: false,
        };
      },
    }),
    AuthModule,
    NotificationsModule,
    DashboardModule,
    UploadsModule,
    TargetClientsModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
