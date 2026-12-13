import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { SaveClientDto } from '../clients/dto/client.dto';
import { AuthenticatedRequest } from '../auth/auth.guard';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';
import { CreateTargetClientDto } from './dto/target-client.dto';
import { TargetClientsService } from './target-clients.service';

@Controller('target-clients')
export class TargetClientsController {
  constructor(private readonly targetClientsService: TargetClientsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  findForUser(@Req() request: AuthenticatedRequest) {
    return this.targetClientsService.findForUser(request.user);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  create(
    @Body() body: CreateTargetClientDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.targetClientsService.create(body, request.user);
  }

  @Patch(':id/approve')
  @Roles(UserRole.ADMIN)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveClientDto,
    @Query('month') month?: string,
  ) {
    return this.targetClientsService.approve(id, body, month);
  }

  @Patch(':id/decline')
  @Roles(UserRole.ADMIN)
  decline(@Param('id', ParseIntPipe) id: number) {
    return this.targetClientsService.decline(id);
  }
}
