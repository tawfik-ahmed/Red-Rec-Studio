import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Client } from './schemas/client.schema';
import { ClientMonthlyProgress } from './schemas/client-monthly-progress.schema';
import { ClientPayment } from './schemas/client-payment.schema';
import { CloudinaryModule } from '../uploads/cloudinary.module';
import {
  ClientPaymentsController,
  ClientsController,
} from './clients.controller';
import { ClientsService } from './clients.service';

@Module({
  imports: [
    CloudinaryModule,
    TypeOrmModule.forFeature([
      Client,
      ClientMonthlyProgress,
      ClientPayment,
    ]),
  ],
  controllers: [ClientsController, ClientPaymentsController],
  providers: [ClientsService],
  exports: [ClientsService],
})
export class ClientsModule {}
