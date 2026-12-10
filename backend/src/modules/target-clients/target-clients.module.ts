import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule } from '../clients/clients.module';
import { CounterModule } from '../common/counter.module';
import { Employee, EmployeeSchema } from '../employees/models/employee.schema';
import { TargetClient, TargetClientSchema } from './models/target-client.schema';
import { TargetClientsController } from './target-clients.controller';
import { TargetClientsService } from './target-clients.service';

@Module({
  imports: [
    ClientsModule,
    CounterModule,
    MongooseModule.forFeature([
      { name: Employee.name, schema: EmployeeSchema },
      { name: TargetClient.name, schema: TargetClientSchema },
    ]),
  ],
  controllers: [TargetClientsController],
  providers: [TargetClientsService],
})
export class TargetClientsModule {}
