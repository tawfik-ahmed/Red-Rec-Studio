import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { CounterModule } from '../common/counter.module';
import { EmployeesModule } from '../employees/employees.module';
import { SettingsModule } from '../settings/settings.module';
import { TasksModule } from '../tasks/tasks.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    ClientsModule,
    EmployeesModule,
    TasksModule,
    SettingsModule,
    CounterModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
