import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AddPaymentDto, SaveClientDto, UpdateProgressDto } from './dto/client.dto';
import { ClientsService } from './clients.service';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: SaveClientDto, @Query('month') month?: string) {
    return this.clientsService.saveClient(body, month);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveClientDto,
    @Query('month') month?: string,
  ) {
    return this.clientsService.saveClient({ ...body, id }, month);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.clientsService.deleteClient(id);
    return { ok: true };
  }

  @Patch(':id/progress')
  @Roles(UserRole.ADMIN)
  updateProgress(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateProgressDto,
  ) {
    return this.clientsService.updateProgress(id, body);
  }

}

@Controller('payments')
export class ClientPaymentsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  add(@Body() body: AddPaymentDto) {
    return this.clientsService.addPayment(body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.clientsService.deletePayment(id);
    return { ok: true };
  }
}
