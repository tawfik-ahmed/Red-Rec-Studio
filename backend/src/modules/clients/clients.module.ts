import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CounterModule } from '../common/counter.module';
import { CloudinaryModule } from '../uploads/cloudinary.module';
import {
  ClientMonthlyProgress,
  ClientMonthlyProgressSchema,
} from './models/client-monthly-progress.schema';
import { ClientPayment, ClientPaymentSchema } from './models/client-payment.schema';
import { Client, ClientSchema } from './models/client.schema';
import { Task, TaskSchema } from '../tasks/models/task.schema';
import { LongTask, LongTaskSchema } from '../tasks/models/long-task.schema';
import {
  ClientPaymentsController,
  ClientsController,
} from './clients.controller';
import { ClientsService } from './clients.service';

@Module({
  imports: [
    CounterModule,
    CloudinaryModule,
    MongooseModule.forFeature([
      { name: Client.name, schema: ClientSchema },
      { name: ClientMonthlyProgress.name, schema: ClientMonthlyProgressSchema },
      { name: ClientPayment.name, schema: ClientPaymentSchema },
      { name: Task.name, schema: TaskSchema },
      { name: LongTask.name, schema: LongTaskSchema },
    ]),
  ],
  controllers: [ClientsController, ClientPaymentsController],
  providers: [ClientsService],
  exports: [ClientsService, MongooseModule],
})
export class ClientsModule {}
