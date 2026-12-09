import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule } from '../clients/clients.module';
import { CounterModule } from '../common/counter.module';
import { Employee, EmployeeSchema } from '../employees/models/employee.schema';
import { LongTask, LongTaskSchema } from './models/long-task.schema';
import { LongTasksController } from './long-tasks.controller';
import { LongTasksService } from './long-tasks.service';
import { Task, TaskSchema } from './models/task.schema';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    CounterModule,
    ClientsModule,
    MongooseModule.forFeature([
      { name: Task.name, schema: TaskSchema },
      { name: LongTask.name, schema: LongTaskSchema },
      { name: Employee.name, schema: EmployeeSchema },
    ]),
  ],
  controllers: [TasksController, LongTasksController],
  providers: [TasksService, LongTasksService],
  exports: [TasksService, LongTasksService, MongooseModule],
})
export class TasksModule {}
