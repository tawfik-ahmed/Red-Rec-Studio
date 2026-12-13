import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { SaveTaskDto } from './dto/task.dto';
import { TasksService } from './tasks.service';
import { Roles } from '../auth/auth.decorators';
import { UserRole } from '../auth/schemas/user.schema';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.tasksService.findById(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: SaveTaskDto) {
    return this.tasksService.saveTask(body);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() body: SaveTaskDto) {
    return this.tasksService.saveTask({ ...body, id });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.tasksService.deleteTask(id);
    return { ok: true };
  }
}
