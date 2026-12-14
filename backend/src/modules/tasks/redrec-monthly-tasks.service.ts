import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client } from '../clients/schemas/client.schema';
import { LongTask } from './schemas/long-task.schema';
import { RedRecMonthlyTask } from './schemas/redrec-monthly-task.schema';
import { Task } from './schemas/task.schema';
import { SaveRedRecMonthlyTaskDto } from './dto/redrec-monthly-task.dto';
import { NotificationsService } from '../notifications/notifications.service';
import {
  calculateRedRecMonthlyTaskProgress,
  PACKAGE_FIELD_BY_CATEGORY,
} from './redrec-monthly-task-progress';

const CATEGORY_NAME_AR: Record<string, string> = {
  shooting: 'التصوير',
  videos: 'الفيديوهات',
  content: 'المحتوى',
  designs: 'التصميمات',
  stories: 'القصص',
  posts: 'المنشورات',
};

@Injectable()
export class RedRecMonthlyTasksService {
  constructor(
    @InjectRepository(RedRecMonthlyTask)
    private readonly goalRepository: Repository<RedRecMonthlyTask>,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findForMonth(
    month: string,
    tasks: Task[],
    longTasks: Array<Omit<LongTask, 'progress_synced_count'>>,
    clients: Client[],
  ) {
    const activeClients = clients.filter((client) => client.status === 'active');
    const existingGoals = await this.goalRepository.find({
      where: { month },
      order: { id: 'ASC' },
    });
    const goalsByCategory = new Map<string, RedRecMonthlyTask>();
    for (const goal of existingGoals) {
      if (!goalsByCategory.has(goal.category)) {
        goalsByCategory.set(goal.category, goal);
      }
    }

    const goals: RedRecMonthlyTask[] = [];
    for (const [category, packageField] of Object.entries(
      PACKAGE_FIELD_BY_CATEGORY,
    )) {
      const targetCount = activeClients.reduce(
        (total, client) => total + Number(client[packageField] || 0),
        0,
      );
      if (!targetCount) continue;

      let goal = goalsByCategory.get(category);
      if (!goal) {
        goal = await this.goalRepository.save(
          this.goalRepository.create({
            title: category,
            category,
            month,
            progress_mode: 'count',
            target_count: targetCount,
            description: '',
          }),
        );
        goalsByCategory.set(category, goal);
        await this.notificationsService.sendRedRecGoalAssigned({
          id: goal.id,
          title: `هدف شهري: ${CATEGORY_NAME_AR[category] || category}`,
          month,
        });
      }
      goals.push(goal);
    }

    return goals.map((goal) =>
      calculateRedRecMonthlyTaskProgress(
        {
          ...goal,
          title: goal.category,
          progress_mode: 'count',
          description: '',
        },
        tasks,
        longTasks,
        activeClients,
      ),
    );
  }

  async save(payload: SaveRedRecMonthlyTaskDto) {
    const data = {
      title: payload.title.trim(),
      category: payload.category,
      month: payload.month,
      progress_mode: payload.progress_mode,
      target_count:
        payload.progress_mode === 'percentage' ? 100 : payload.target_count,
      description: payload.description?.trim() || '',
    };

    if (payload.id) {
      const result = await this.goalRepository.update(
        { id: payload.id },
        data,
      );
      if (result.affected === 0) {
        throw new NotFoundException('Red-Rec monthly task not found.');
      }
      await this.notificationsService.sendRedRecGoalAssigned({
        id: payload.id,
        title: data.title,
        month: data.month,
      });
      return { id: payload.id };
    }

    const goal = await this.goalRepository.save(
      this.goalRepository.create(data),
    );
    await this.notificationsService.sendRedRecGoalAssigned({
      id: goal.id,
      title: goal.title,
      month: goal.month,
    });
    return { id: goal.id };
  }

  async delete(id: number): Promise<void> {
    const result = await this.goalRepository.delete({ id });
    if (result.affected === 0) {
      throw new NotFoundException('Red-Rec monthly task not found.');
    }
  }

  findAll() {
    return this.goalRepository.find();
  }
}
