import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from '../employees/schemas/employee.schema';
import { TargetClient } from './schemas/target-client.schema';
import { ClientsModule } from '../clients/clients.module';
import { TargetClientsController } from './target-clients.controller';
import { TargetClientsService } from './target-clients.service';

@Module({
  imports: [
    ClientsModule,
    TypeOrmModule.forFeature([Employee, TargetClient]),
  ],
  controllers: [TargetClientsController],
  providers: [TargetClientsService],
})
export class TargetClientsModule {}
