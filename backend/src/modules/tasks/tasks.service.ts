import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ClientsService } from '../clients/clients.service';
import { CounterService } from '../common/counter.service';
import { getCurrentMonthKey } from '../common/date.utils';
import { SaveTaskDto } from './dto/task.dto';
import { Task, TaskDocument } from './models/task.schema';
import { CATEGORY_TO_PROGRESS_FIELD } from './task.constants';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    @InjectModel(Task.name) private readonly taskModel: Model<TaskDocument>,
    private readonly counterService: CounterService,
    private readonly clientsService: ClientsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  findForMonth(month: string) {
    return this.taskModel.find({ month }).lean();
  }

  findAll() {
    return this.taskModel.find().lean();
  }

  async findById(id: number) {
    const task = await this.taskModel.findOne({ id }).lean();
    if (!task) throw new NotFoundException('Task not found.');
    return task;
  }

  async saveTask(payload: SaveTaskDto) {
    const month = payload.month || getCurrentMonthKey();
    const taskData = {
      title: payload.title,
      client_id: payload.client_id ? Number(payload.client_id) : null,
      employee_id: payload.employee_id ? Number(payload.employee_id) : null,
      category: payload.category || 'videos',
      month,
      status: payload.status || 'todo',
      priority: payload.priority || 'medium',
      due_date: payload.due_date || '',
      notes: payload.notes || '',
    };

    let id: number;
    let assignmentChanged = false;
    if (payload.id) {
      id = Number(payload.id);
      const existing = await this.taskModel.findOne({ id }).lean();
      await this.taskModel.updateOne({ id }, { $set: taskData });
      if (existing) await this.syncPackageCount(id, existing, taskData);
      assignmentChanged =
        Boolean(existing) &&
        Number(existing?.employee_id || 0) !==
          Number(taskData.employee_id || 0);
    } else {
      id = await this.counterService.nextId('tasks');
      await this.taskModel.create({ id, ...taskData });
      if (taskData.status === 'delivered' && taskData.client_id) {
        const field = CATEGORY_TO_PROGRESS_FIELD[taskData.category];
        if (field) {
          await this.clientsService.ensureClientMonth(taskData.client_id, month);
          await this.clientsService.incrementProgressField(
            taskData.client_id,
            month,
            field,
            1,
          );
          await this.taskModel.updateOne(
            { id },
            { $set: { counted_in_package: 1 } },
          );
        }
      }
    }

    if (
      taskData.employee_id &&
      (!payload.id || assignmentChanged)
    ) {
      try {
        await this.notificationsService.sendTaskAssigned(taskData.employee_id, {
          id,
          title: taskData.title,
          month,
        });
      } catch (error) {
        this.logger.warn(
          `Task assignment was saved but notification failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }
    return { id };
  }

  private async syncPackageCount(
    taskId: number,
    oldTask: Pick<
      Task,
      'client_id' | 'category' | 'month' | 'status' | 'counted_in_package'
    >,
    newTask: Pick<Task, 'client_id' | 'category' | 'month' | 'status'>,
  ): Promise<void> {
    const wasCounted = Number(oldTask.counted_in_package || 0) === 1;
    const isNowDelivered = newTask.status === 'delivered';
    const oldField = CATEGORY_TO_PROGRESS_FIELD[oldTask.category];
    const newField = CATEGORY_TO_PROGRESS_FIELD[newTask.category];
    const assignmentChanged =
      Number(oldTask.client_id) !== Number(newTask.client_id) ||
      oldField !== newField ||
      oldTask.month !== newTask.month;

    if (wasCounted && (!isNowDelivered || assignmentChanged)) {
      if (oldTask.client_id && oldField) {
        await this.clientsService.decrementProgressField(
          oldTask.client_id,
          oldTask.month,
          oldField,
        );
      }
      await this.taskModel.updateOne(
        { id: taskId },
        { $set: { counted_in_package: 0 } },
      );
    } else if (wasCounted || !isNowDelivered) {
      return;
    }

    if (isNowDelivered && newTask.client_id && newField) {
      await this.clientsService.ensureClientMonth(newTask.client_id, newTask.month);
      await this.clientsService.incrementProgressField(
        newTask.client_id,
        newTask.month,
        newField,
        1,
      );
      await this.taskModel.updateOne(
        { id: taskId },
        { $set: { counted_in_package: 1 } },
      );
    }
  }

  async deleteTask(taskId: number): Promise<void> {
    const existing = await this.taskModel.findOne({ id: taskId }).lean();
    if (existing?.counted_in_package && existing.client_id) {
      const field = CATEGORY_TO_PROGRESS_FIELD[existing.category];
      if (field) {
        await this.clientsService.decrementProgressField(
          existing.client_id,
          existing.month,
          field,
        );
      }
    }
    await this.taskModel.deleteOne({ id: taskId });
  }
}
