import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NextFunction, Request, Response } from 'express';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);

  app.setGlobalPrefix('api');
  const frontendDist = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  app.useStaticAssets(frontendDist);
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (
      request.method === 'GET' &&
      !request.path.startsWith('/api') &&
      !path.extname(request.path)
    ) {
      response.sendFile(path.join(frontendDist, 'index.html'));
      return;
    }
    next();
  });

  const corsOrigin = configService.get<string>('CORS_ORIGIN') || 'http://localhost:5173';
  const origins =
    corsOrigin === '*'
      ? true
      : corsOrigin
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  app.enableCors({
    origin: origins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = Number(configService.get<string>('PORT') || 3001);
  await app.listen(port);
  console.log(`RedRec NestJS backend listening on http://localhost:${port}/api`);
}

bootstrap();
