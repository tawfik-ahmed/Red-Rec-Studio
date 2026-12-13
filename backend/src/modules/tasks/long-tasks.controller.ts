import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';
import { getCurrentMonthKey } from '../common/date.utils';
import { SaveLongTaskDto } from './dto/long-task.dto';
import { LongTasksService } from './long-tasks.service';

@Controller('long-tasks')
export class LongTasksController {
  constructor(private readonly longTasksService: LongTasksService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  findForMonth(@Query('month') month?: string) {
    return this.longTasksService.findForMonth(month || getCurrentMonthKey());
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: SaveLongTaskDto) {
    return this.longTasksService.save(body);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveLongTaskDto,
  ) {
    return this.longTasksService.save({ ...body, id });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.longTasksService.delete(id);
    return { ok: true };
  }
}
