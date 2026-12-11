import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as path from 'path';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { AuthModule } from './modules/auth/auth.module';
import { TargetClientsModule } from './modules/target-clients/target-clients.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

const isProduction = process.env.NODE_ENV === 'production';
const envFilePath = path.resolve(
  __dirname,
  '..',
  isProduction ? '.env' : '.env.local',
);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uri = configService.get<string>('MONGODB_URI');
        const isProduction =
          configService.get<string>('NODE_ENV') === 'production';
        if (!uri) {
          throw new Error(
            `MONGODB_URI is required. Set it in backend/${isProduction ? '.env' : '.env.local'}.`,
          );
        }
        return {
          uri,
          dbName: configService.get<string>('MONGODB_DB') || 'redrec_system',
          ...(isProduction ? { tls: true } : {}),
        };
      },
    }),
    AuthModule,
    NotificationsModule,
    DashboardModule,
    UploadsModule,
    TargetClientsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
