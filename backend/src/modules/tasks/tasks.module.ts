import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule } from '../clients/clients.module';
import { CounterModule } from '../common/counter.module';
import { Employee, EmployeeSchema } from '../employees/models/employee.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { LongTask, LongTaskSchema } from './models/long-task.schema';
import { LongTasksController } from './long-tasks.controller';
import { LongTasksService } from './long-tasks.service';
import {
  RedRecMonthlyTask,
  RedRecMonthlyTaskSchema,
} from './models/redrec-monthly-task.schema';
import { RedRecMonthlyTasksController } from './redrec-monthly-tasks.controller';
import { RedRecMonthlyTasksService } from './redrec-monthly-tasks.service';
import { Task, TaskSchema } from './models/task.schema';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    CounterModule,
    ClientsModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: Task.name, schema: TaskSchema },
      { name: LongTask.name, schema: LongTaskSchema },
      { name: RedRecMonthlyTask.name, schema: RedRecMonthlyTaskSchema },
      { name: Employee.name, schema: EmployeeSchema },
    ]),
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
    MongooseModule,
  ],
})
export class TasksModule {}
