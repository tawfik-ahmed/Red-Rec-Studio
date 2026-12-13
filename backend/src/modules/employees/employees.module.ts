import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/schemas/user.schema';
import { Employee } from './schemas/employee.schema';
import {
  EmployeeSalaryInstallment,
  EmployeeSalaryRecord,
} from './schemas/employee-salary-record.schema';
import { LongTask } from '../tasks/schemas/long-task.schema';
import { Task } from '../tasks/schemas/task.schema';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../uploads/cloudinary.module';
import {
  EmployeesController,
  SalariesController,
} from './employees.controller';
import { EmployeesService } from './employees.service';

@Module({
  imports: [
    AuthModule,
    CloudinaryModule,
    TypeOrmModule.forFeature([
      Employee,
      EmployeeSalaryRecord,
      EmployeeSalaryInstallment,
      Task,
      LongTask,
      User,
    ]),
  ],
  controllers: [EmployeesController, SalariesController],
  providers: [EmployeesService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
