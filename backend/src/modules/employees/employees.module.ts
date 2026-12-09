import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { CounterModule } from '../common/counter.module';
import { CloudinaryModule } from '../uploads/cloudinary.module';
import { Task, TaskSchema } from '../tasks/models/task.schema';
import { LongTask, LongTaskSchema } from '../tasks/models/long-task.schema';
import {
  EmployeeSalaryRecord,
  EmployeeSalaryRecordSchema,
} from './models/employee-salary-record.schema';
import { Employee, EmployeeSchema } from './models/employee.schema';
import {
  EmployeesController,
  SalariesController,
} from './employees.controller';
import { EmployeesService } from './employees.service';

@Module({
  imports: [
    AuthModule,
    CounterModule,
    CloudinaryModule,
    MongooseModule.forFeature([
      { name: Employee.name, schema: EmployeeSchema },
      { name: EmployeeSalaryRecord.name, schema: EmployeeSalaryRecordSchema },
      { name: Task.name, schema: TaskSchema },
      { name: LongTask.name, schema: LongTaskSchema },
    ]),
  ],
  controllers: [EmployeesController, SalariesController],
  providers: [EmployeesService],
  exports: [EmployeesService, MongooseModule],
})
export class EmployeesModule {}
