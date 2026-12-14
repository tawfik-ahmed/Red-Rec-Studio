import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { Client } from '../clients/schemas/client.schema';
import { Employee } from '../employees/schemas/employee.schema';
import { LongTask } from './schemas/long-task.schema';
import { ClientsService } from '../clients/clients.service';
import { SaveLongTaskDto } from './dto/long-task.dto';
import { CATEGORY_TO_PROGRESS_FIELD } from './task.constants';
import { NotificationsService } from '../notifications/notifications.service';

type LongTaskData = Pick<
  LongTask,
  | 'title'
  | 'client_id'
  | 'employee_id'
  | 'category'
  | 'month'
  | 'target_count'
  | 'completed_count'
  | 'extra_count'
>;

@Injectable()
export class LongTasksService implements OnModuleInit {
  private readonly logger = new Logger(LongTasksService.name);

  constructor(
    @InjectRepository(LongTask)
    private readonly longTaskRepository: Repository<LongTask>,
    private readonly dataSource: DataSource,
    private readonly clientsService: ClientsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const legacyTasks = await this.longTaskRepository.findBy({
      progress_synced_count: IsNull(),
    });

    for (const task of legacyTasks) {
      const progressField = CATEGORY_TO_PROGRESS_FIELD[task.category];
      const completedCount = progressField
        ? Number(task.completed_count || 0)
        : 0;
      await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(LongTask);
        const claim = await repository.update(
          { id: task.id, progress_synced_count: IsNull() },
          { progress_synced_count: completedCount },
        );
        if (claim.affected === 0 || completedCount === 0 || !progressField) {
          return;
        }
        await this.applyClientProgress(
          task.client_id,
          task.month,
          progressField,
          completedCount,
          manager,
        );
      });
    }
  }

  async findForMonth(
    month: string,
  ): Promise<Array<Omit<LongTask, 'progress_synced_count'>>> {
    const tasks = await this.longTaskRepository.find({
      where: { month },
      order: { id: 'DESC' },
    });
    return tasks.map(({ progress_synced_count, ...task }) => task);
  }

  async save(payload: SaveLongTaskDto) {
    const extraCount = payload.extra_count || 0;
    this.validateProgress(
      payload.target_count,
      payload.completed_count,
      extraCount,
    );

    const data: LongTaskData = {
      title: payload.title.trim(),
      client_id: payload.client_id,
      employee_id: payload.employee_id,
      category: payload.category,
      month: payload.month,
      target_count: payload.target_count,
      completed_count: payload.completed_count,
      extra_count: extraCount,
    };
    const entityData: Partial<LongTask> = {
      ...data,
      notes: payload.notes?.trim() || '',
    };

    const saved = await this.dataSource.transaction(async (manager) => {
      await this.ensureAssignmentsExist(
        payload.client_id,
        payload.employee_id,
        manager,
      );
      const repository = manager.getRepository(LongTask);
      let assignmentChanged = false;

      if (payload.id) {
        const existing = await repository.findOneBy({
          id: payload.id,
        });
        if (!existing) throw new NotFoundException('Long task not found.');

        await repository.update({ id: payload.id }, entityData);
        await this.syncClientProgress(existing, data, manager);
        await this.updateSyncedCount(payload.id, data, manager);
        assignmentChanged =
          existing.employee_id !== data.employee_id ||
          existing.client_id !== data.client_id ||
          existing.month !== data.month;
        return { id: payload.id, assignmentChanged };
      }

      const longTask = await repository.save(
        repository.create({
          ...entityData,
          created_at: new Date().toISOString(),
          progress_synced_count: 0,
        }),
      );
      await this.syncClientProgress(null, data, manager);
      await this.updateSyncedCount(longTask.id, data, manager);
      return { id: longTask.id, assignmentChanged: true };
    });
    if (!payload.id || saved.assignmentChanged) {
      try {
        await this.notificationsService.sendTaskAssigned(data.employee_id, {
          id: saved.id,
          title: data.title,
          month: data.month,
          taskType: 'monthly',
          isDone: data.completed_count >= payload.target_count,
        });
      } catch (error) {
        this.logger.warn(
          `Monthly task was saved but notification failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }
    return { id: saved.id };
  }

  async delete(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(LongTask);
      const task = await repository.findOneBy({ id });
      if (!task) throw new NotFoundException('Long task not found.');
      await this.syncClientProgress(task, null, manager);
      await repository.delete({ id });
    });
  }

  private async syncClientProgress(
    oldTask: Pick<
      LongTask,
      | 'client_id'
      | 'category'
      | 'month'
      | 'target_count'
      | 'completed_count'
      | 'extra_count'
      | 'progress_synced_count'
    > | null,
    newTask: LongTaskData | null,
    manager: EntityManager,
  ): Promise<void> {
    const oldField = oldTask
      ? CATEGORY_TO_PROGRESS_FIELD[oldTask.category]
      : undefined;
    const newField = newTask
      ? CATEGORY_TO_PROGRESS_FIELD[newTask.category]
      : undefined;
    const sameAssignment =
      oldTask !== null &&
      newTask !== null &&
      oldTask.client_id === newTask.client_id &&
      oldTask.month === newTask.month &&
      oldField === newField;
    const oldSyncedCount = Number(oldTask?.progress_synced_count || 0);
    const newIncludedCompleted = newTask
      ? Math.min(
          Number(newTask.completed_count || 0),
          Math.max(
            0,
            Number(newTask.target_count || 0) -
              Number(newTask.extra_count || 0),
          ),
        )
      : 0;

    if (oldTask && oldField && !sameAssignment && oldSyncedCount > 0) {
      await this.applyClientProgress(
        oldTask.client_id,
        oldTask.month,
        oldField,
        -oldSyncedCount,
        manager,
      );
    }

    if (newTask && newField) {
      const amount = sameAssignment
        ? newIncludedCompleted - oldSyncedCount
        : newIncludedCompleted;
      if (amount !== 0) {
        await this.applyClientProgress(
          newTask.client_id,
          newTask.month,
          newField,
          amount,
          manager,
        );
      }
    }
  }

  private updateSyncedCount(
    id: number,
    task: Pick<
      LongTask,
      'category' | 'completed_count' | 'target_count' | 'extra_count'
    >,
    manager: EntityManager,
  ) {
    const progressField = CATEGORY_TO_PROGRESS_FIELD[task.category];
    return manager.getRepository(LongTask).update(
      { id },
      {
        progress_synced_count: progressField
          ? Math.min(
              Number(task.completed_count || 0),
              Math.max(
                0,
                Number(task.target_count || 0) -
                  Number(task.extra_count || 0),
              ),
            )
          : 0,
      },
    );
  }

  private async applyClientProgress(
    clientId: number,
    month: string,
    field: string,
    amount: number,
    manager: EntityManager,
  ): Promise<void> {
    await this.clientsService.ensureClientMonth(clientId, month, manager);
    await this.clientsService.incrementProgressField(
      clientId,
      month,
      field,
      amount,
      manager,
    );
  }

  private validateProgress(
    targetCount: number,
    completedCount: number,
    extraCount: number,
  ): void {
    if (completedCount > targetCount) {
      throw new BadRequestException(
        'Completed count cannot exceed the monthly target.',
      );
    }
    if (extraCount > targetCount) {
      throw new BadRequestException(
        'Extra count cannot exceed the monthly target.',
      );
    }
  }

  private async ensureAssignmentsExist(
    clientId: number,
    employeeId: number,
    manager: EntityManager,
  ): Promise<void> {
    const [client, employee] = await Promise.all([
      manager.getRepository(Client).existsBy({ id: clientId }),
      manager.getRepository(Employee).existsBy({ id: employeeId }),
    ]);
    if (!client) throw new NotFoundException('Client not found.');
    if (!employee) throw new NotFoundException('Employee not found.');
  }
}
