import { Injectable, Logger, NotFoundException } from '@nestjs/common';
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
    const taskData: Pick<
      Task,
      | 'title'
      | 'client_id'
      | 'employee_id'
      | 'category'
      | 'month'
      | 'status'
      | 'priority'
      | 'due_date'
      | 'notes'
    > = {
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
        if (taskData.status === 'delivered' && taskData.client_id) {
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

  private async syncPackageCount(
    taskId: number,
    oldTask: Pick<
      Task,
      'client_id' | 'category' | 'month' | 'status' | 'counted_in_package'
    >,
    newTask: Pick<Task, 'client_id' | 'category' | 'month' | 'status'>,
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
      oldTask.month !== newTask.month;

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
    } else if (wasCounted || !isNowDelivered) {
      return;
    }

    if (isNowDelivered && newTask.client_id && newField) {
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
