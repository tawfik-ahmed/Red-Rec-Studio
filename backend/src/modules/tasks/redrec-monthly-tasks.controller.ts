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
import { ClientsService } from '../clients/clients.service';
import { SaveRedRecMonthlyTaskDto } from './dto/redrec-monthly-task.dto';
import { LongTasksService } from './long-tasks.service';
import { RedRecMonthlyTasksService } from './redrec-monthly-tasks.service';
import { TasksService } from './tasks.service';

@Controller('redrec-monthly-tasks')
export class RedRecMonthlyTasksController {
  constructor(
    private readonly redRecMonthlyTasksService: RedRecMonthlyTasksService,
    private readonly tasksService: TasksService,
    private readonly longTasksService: LongTasksService,
    private readonly clientsService: ClientsService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MEMBER)
  async findForMonth(@Query('month') month?: string) {
    const targetMonth = month || getCurrentMonthKey();
    const [tasks, longTasks, clients] = await Promise.all([
      this.tasksService.findForMonth(targetMonth),
      this.longTasksService.findForMonth(targetMonth),
      this.clientsService.findAll(),
    ]);
    return this.redRecMonthlyTasksService.findForMonth(
      targetMonth,
      tasks,
      longTasks,
      clients,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: SaveRedRecMonthlyTaskDto) {
    return this.redRecMonthlyTasksService.save(body);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveRedRecMonthlyTaskDto,
  ) {
    return this.redRecMonthlyTasksService.save({ ...body, id });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.redRecMonthlyTasksService.delete(id);
    return { ok: true };
  }
}
