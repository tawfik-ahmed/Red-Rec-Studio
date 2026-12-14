import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/auth.decorators';

@Controller('ping')

export class HealthController {
  @Get()
  @SkipThrottle()
  @Public()
  ping() {
    return { status: 'ok' };
  }
}
