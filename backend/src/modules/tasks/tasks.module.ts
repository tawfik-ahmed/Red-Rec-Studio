import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LongTask } from './schemas/long-task.schema';
import { RedRecMonthlyTask } from './schemas/redrec-monthly-task.schema';
import { Task } from './schemas/task.schema';
import { ClientsModule } from '../clients/clients.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LongTasksController } from './long-tasks.controller';
import { LongTasksService } from './long-tasks.service';
import { RedRecMonthlyTasksController } from './redrec-monthly-tasks.controller';
import { RedRecMonthlyTasksService } from './redrec-monthly-tasks.service';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    ClientsModule,
    NotificationsModule,
    TypeOrmModule.forFeature([Task, LongTask, RedRecMonthlyTask]),
  ],
  controllers: [
    TasksController,
    LongTasksController,
    RedRecMonthlyTasksController,
  ],
  providers: [TasksService, LongTasksService, RedRecMonthlyTasksService],
  exports: [
    TasksService,
    LongTasksService,
    RedRecMonthlyTasksService,
  ],
})
export class TasksModule {}
