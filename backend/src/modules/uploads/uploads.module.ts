import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Client } from '../clients/schemas/client.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { CloudinaryModule } from './cloudinary.module';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [
    CloudinaryModule,
    TypeOrmModule.forFeature([Client, Employee]),
  ],
  controllers: [UploadsController],
  providers: [UploadsService],
})
export class UploadsModule {}
