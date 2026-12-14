import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.guard';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';
import {
  RegisterPushSubscriptionDto,
  RemovePushSubscriptionDto,
} from './dto/push-subscription.dto';
import { MarkTaskNotificationReadDto } from './dto/mark-task-notification-read.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Get('vapid-public-key')
  getVapidPublicKey() {
    return { publicKey: this.notificationsService.getPublicKey() };
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Get('subscriptions')
  listSubscriptions(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.listSubscriptions(request.user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Get('task-history')
  listTaskNotifications(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.listTaskNotifications(request.user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Patch('task-history/read')
  markTaskNotificationRead(
    @Req() request: AuthenticatedRequest,
    @Body() body: MarkTaskNotificationReadDto,
  ) {
    return this.notificationsService.markTaskNotificationRead(
      request.user.id,
      body.taskId,
      body.taskType,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Patch('task-history/read-all')
  markAllTaskNotificationsRead(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.markAllTaskNotificationsRead(
      request.user.id,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Post('subscriptions')
  registerSubscription(
    @Req() request: AuthenticatedRequest,
    @Body() body: RegisterPushSubscriptionDto,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.notificationsService.registerSubscription(
      request.user.id,
      body,
      userAgent,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Delete('subscriptions')
  removeSubscription(
    @Req() request: AuthenticatedRequest,
    @Body() body: RemovePushSubscriptionDto,
  ) {
    return this.notificationsService.removeSubscription(
      request.user.id,
      body.endpoint,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  @Post('test')
  testNotification(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.sendTestNotification(request.user.id);
  }
}
