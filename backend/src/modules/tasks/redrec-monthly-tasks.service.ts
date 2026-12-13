import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LongTask } from './schemas/long-task.schema';
import { RedRecMonthlyTask } from './schemas/redrec-monthly-task.schema';
import { Task } from './schemas/task.schema';
import { SaveRedRecMonthlyTaskDto } from './dto/redrec-monthly-task.dto';

@Injectable()
export class RedRecMonthlyTasksService {
  constructor(
    @InjectRepository(RedRecMonthlyTask)
    private readonly goalRepository: Repository<RedRecMonthlyTask>,
  ) {}

  async findForMonth(
    month: string,
    tasks: Task[],
    longTasks: Array<Omit<LongTask, 'progress_synced_count'>>,
  ) {
    const goals = await this.goalRepository.find({
      where: { month },
      order: { id: 'ASC' },
    });
    return goals.map((goal) => {
      const linkedTasks = tasks.filter(
        (task) =>
          task.client_id &&
          task.category === goal.category &&
          task.month === month,
      );
      const linkedLongTasks = longTasks.filter(
        (task) => task.category === goal.category && task.month === month,
      );
      const completedCount =
        linkedTasks.filter((task) => task.status === 'delivered').length +
        linkedLongTasks.reduce(
          (total, task) => total + Number(task.completed_count || 0),
          0,
        );

      if (goal.progress_mode === 'percentage') {
        const targetCount =
          linkedTasks.length +
          linkedLongTasks.reduce(
            (total, task) => total + Number(task.target_count || 0),
            0,
          );
        const progressPercent = targetCount
          ? Math.min(100, Math.round((completedCount / targetCount) * 100))
          : 0;
        return {
          ...goal,
          completed_count: progressPercent,
          progress_percent: progressPercent,
          linked_task_count: linkedTasks.length + linkedLongTasks.length,
        };
      }

      const target = Number(goal.target_count || 0);
      return {
        ...goal,
        completed_count: Math.min(target, completedCount),
        progress_percent: target
          ? Math.min(100, Math.round((completedCount / target) * 100))
          : 0,
        linked_task_count: linkedTasks.length + linkedLongTasks.length,
      };
    });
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
      return { id: payload.id };
    }

    const goal = await this.goalRepository.save(
      this.goalRepository.create(data),
    );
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
