import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Task } from './schemas/task.schema';
import { ClientsService } from '../clients/clients.service';
import { getCurrentMonthKey } from '../common/date.utils';
import { NotificationsService } from '../notifications/notifications.service';
import { SaveTaskDto } from './dto/task.dto';
import { CATEGORY_TO_PROGRESS_FIELD } from './task.constants';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    private readonly dataSource: DataSource,
    private readonly clientsService: ClientsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  findForMonth(month: string) {
    return this.taskRepository.findBy({ month });
  }

  findAll() {
    return this.taskRepository.find();
  }

  async findById(id: number) {
    const task = await this.taskRepository.findOneBy({ id });
    if (!task) throw new NotFoundException('Task not found.');
    return task;
  }

  async saveTask(payload: SaveTaskDto) {
    const month = payload.month || getCurrentMonthKey();
    const taskType =
      payload.task_type ||
      (payload.is_additional ? 'extra' : 'weekly');
    const isAdditional = taskType === 'extra';
    if (
      payload.task_type &&
      payload.is_additional !== undefined &&
      Boolean(payload.is_additional) !== isAdditional
    ) {
      throw new BadRequestException('Task type and additional flag do not match.');
    }
    const taskData: Pick<
      Task,
      | 'title'
      | 'client_id'
      | 'employee_id'
      | 'category'
      | 'month'
      | 'status'
      | 'priority'
      | 'task_type'
      | 'start_date'
      | 'end_date'
      | 'due_date'
      | 'notes'
      | 'is_additional'
    > = {
      title: payload.title,
      client_id: payload.client_id ? Number(payload.client_id) : null,
      employee_id: payload.employee_id ? Number(payload.employee_id) : null,
      category: payload.category || 'videos',
      month,
      status: payload.status || 'todo',
      priority: payload.priority || 'medium',
      task_type: taskType,
      start_date: taskType === 'weekly' ? payload.start_date || '' : '',
      end_date: taskType === 'weekly' ? payload.end_date || '' : '',
      due_date:
        taskType === 'weekly' ? payload.end_date || '' : payload.due_date || '',
      notes: payload.notes || '',
      is_additional: Number(isAdditional),
    };
    if (taskType === 'single' && !taskData.client_id) {
      throw new BadRequestException(
        'A single task must be assigned to a client so it counts toward the monthly plan.',
      );
    }
    if (!payload.id && !taskData.employee_id) {
      throw new BadRequestException('A task must be assigned to a team member.');
    }
    if (taskType === 'weekly') {
      if (
        !this.isDueDateInMonth(taskData.start_date, month) ||
        !this.isDueDateInMonth(taskData.end_date, month) ||
        taskData.start_date > taskData.end_date
      ) {
        throw new BadRequestException(
          'A weekly task must have valid start and end dates within its selected month.',
        );
      }
    } else if (!this.isDueDateInMonth(taskData.due_date, month)) {
      throw new BadRequestException(
        'A single or additional task must have a valid date within its selected month.',
      );
    }
    if (taskData.is_additional && !taskData.client_id) {
      throw new BadRequestException(
        'An additional task must include a client.',
      );
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const taskRepository = manager.getRepository(Task);
      let id: number;
      let assignmentChanged = false;
      if (payload.id) {
        id = Number(payload.id);
        const existing = await taskRepository.findOneBy({ id });
        await taskRepository.update({ id }, taskData);
        if (existing) {
          await this.syncPackageCount(id, existing, taskData, manager);
        }
        assignmentChanged =
          Boolean(existing) &&
          Number(existing?.employee_id || 0) !==
            Number(taskData.employee_id || 0);
      } else {
        const task = await taskRepository.save(
          taskRepository.create({
            ...taskData,
            created_at: new Date().toISOString(),
          }),
        );
        id = task.id;
        if (
          taskData.status === 'delivered' &&
          taskData.client_id &&
          !taskData.is_additional
        ) {
          const field = CATEGORY_TO_PROGRESS_FIELD[taskData.category || ''];
          if (field) {
            await this.clientsService.ensureClientMonth(
              taskData.client_id,
              month,
              manager,
            );
            await this.clientsService.incrementProgressField(
              taskData.client_id,
              month,
              field,
              1,
              manager,
            );
            await taskRepository.update({ id }, { counted_in_package: 1 });
          }
        }
      }
      return { id, assignmentChanged };
    });

    if (
      taskData.employee_id &&
      (!payload.id || saved.assignmentChanged)
    ) {
      try {
        await this.notificationsService.sendTaskAssigned(taskData.employee_id, {
          id: saved.id,
          title: taskData.title || '',
          month,
          taskType: taskData.task_type,
          isDone: taskData.status === 'delivered',
        });
      } catch (error) {
        this.logger.warn(
          `Task assignment was saved but notification failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }
    return { id: saved.id };
  }

  private isDueDateInMonth(value: string, month: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.slice(0, 7) !== month) {
      return false;
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }

  private async syncPackageCount(
    taskId: number,
    oldTask: Pick<
      Task,
      | 'client_id'
      | 'category'
      | 'month'
      | 'status'
      | 'counted_in_package'
      | 'is_additional'
    >,
    newTask: Pick<
      Task,
      'client_id' | 'category' | 'month' | 'status' | 'is_additional'
    >,
    manager: EntityManager,
  ): Promise<void> {
    const taskRepository = manager.getRepository(Task);
    const wasCounted = Number(oldTask.counted_in_package || 0) === 1;
    const isNowDelivered = newTask.status === 'delivered';
    const oldField = CATEGORY_TO_PROGRESS_FIELD[oldTask.category];
    const newField = CATEGORY_TO_PROGRESS_FIELD[newTask.category || ''];
    const assignmentChanged =
      Number(oldTask.client_id) !== Number(newTask.client_id) ||
      oldField !== newField ||
      oldTask.month !== newTask.month ||
      Boolean(oldTask.is_additional) !== Boolean(newTask.is_additional);

    if (wasCounted && (!isNowDelivered || assignmentChanged)) {
      if (oldTask.client_id && oldField) {
        await this.clientsService.decrementProgressField(
          oldTask.client_id,
          oldTask.month,
          oldField,
          manager,
        );
      }
      await taskRepository.update(
        { id: taskId },
        { counted_in_package: 0 },
      );
    }

    if (
      !isNowDelivered ||
      !newTask.client_id ||
      !newField ||
      newTask.is_additional ||
      (wasCounted && !assignmentChanged)
    ) {
      return;
    }

    await this.clientsService.ensureClientMonth(
      newTask.client_id,
      newTask.month,
      manager,
    );
    await this.clientsService.incrementProgressField(
      newTask.client_id,
      newTask.month,
      newField,
      1,
      manager,
    );
    await taskRepository.update(
      { id: taskId },
      { counted_in_package: 1 },
    );
  }

  async deleteTask(taskId: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const taskRepository = manager.getRepository(Task);
      const existing = await taskRepository.findOneBy({ id: taskId });
      if (!existing) throw new NotFoundException('Task not found.');
      if (existing.counted_in_package && existing.client_id) {
        const field = CATEGORY_TO_PROGRESS_FIELD[existing.category];
        if (field) {
          await this.clientsService.decrementProgressField(
            existing.client_id,
            existing.month,
            field,
            manager,
          );
        }
      }
      await taskRepository.delete({ id: taskId });
    });
  }
}
