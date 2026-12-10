import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { stripMongoMeta } from '../common/date.utils';
import { SaveRedRecMonthlyTaskDto } from './dto/redrec-monthly-task.dto';
import { LongTask } from './models/long-task.schema';
import {
  RedRecMonthlyTask,
  RedRecMonthlyTaskDocument,
} from './models/redrec-monthly-task.schema';
import { Task } from './models/task.schema';

@Injectable()
export class RedRecMonthlyTasksService {
  constructor(
    @InjectModel(RedRecMonthlyTask.name)
    private readonly goalModel: Model<RedRecMonthlyTaskDocument>,
    private readonly counterService: CounterService,
  ) {}

  async findForMonth(
    month: string,
    tasks: Task[],
    longTasks: LongTask[],
  ) {
    const goals = await this.goalModel.find({ month }).sort({ id: 1 }).lean();
    return goals.map((rawGoal) => {
      const goal = stripMongoMeta(rawGoal);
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
      const result = await this.goalModel.updateOne(
        { id: payload.id },
        { $set: data },
      );
      if (result.matchedCount === 0) {
        throw new NotFoundException('Red-Rec monthly task not found.');
      }
      return { id: payload.id };
    }

    const id = await this.counterService.nextId('redrec_monthly_tasks');
    await this.goalModel.create({ id, ...data });
    return { id };
  }

  async delete(id: number): Promise<void> {
    const result = await this.goalModel.deleteOne({ id });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Red-Rec monthly task not found.');
    }
  }

  findAll() {
    return this.goalModel.find().lean();
  }
}
