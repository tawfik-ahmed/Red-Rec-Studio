import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { Client, ClientDocument } from '../clients/models/client.schema';
import { ClientsService } from '../clients/clients.service';
import { Employee, EmployeeDocument } from '../employees/models/employee.schema';
import { SaveLongTaskDto } from './dto/long-task.dto';
import { LongTask, LongTaskDocument } from './models/long-task.schema';
import { CATEGORY_TO_PROGRESS_FIELD } from './task.constants';

@Injectable()
export class LongTasksService implements OnModuleInit {
  constructor(
    @InjectModel(LongTask.name)
    private readonly longTaskModel: Model<LongTaskDocument>,
    @InjectModel(Client.name)
    private readonly clientModel: Model<ClientDocument>,
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    private readonly counterService: CounterService,
    private readonly clientsService: ClientsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const legacyTasks = await this.longTaskModel
      .find({ progress_synced_count: { $exists: false } })
      .lean();

    for (const task of legacyTasks) {
      const progressField = CATEGORY_TO_PROGRESS_FIELD[task.category];
      const completedCount = progressField
        ? Number(task.completed_count || 0)
        : 0;
      const claim = await this.longTaskModel.updateOne(
        { id: task.id, progress_synced_count: { $exists: false } },
        { $set: { progress_synced_count: completedCount } },
      );
      if (
        claim.matchedCount === 0 ||
        completedCount === 0 ||
        !progressField
      ) {
        continue;
      }

      try {
        await this.applyClientProgress(
          task.client_id,
          task.month,
          progressField,
          completedCount,
        );
      } catch (error) {
        await this.longTaskModel.updateOne(
          { id: task.id, progress_synced_count: completedCount },
          { $unset: { progress_synced_count: 1 } },
        );
        throw error;
      }
    }
  }

  findForMonth(month: string) {
    return this.longTaskModel
      .find({ month })
      .select('-progress_synced_count')
      .sort({ id: -1 })
      .lean();
  }

  async save(payload: SaveLongTaskDto) {
    this.validateProgress(payload.target_count, payload.completed_count);
    await this.ensureAssignmentsExist(payload.client_id, payload.employee_id);

    const data = {
      title: payload.title.trim(),
      client_id: payload.client_id,
      employee_id: payload.employee_id,
      category: payload.category,
      month: payload.month,
      target_count: payload.target_count,
      completed_count: payload.completed_count,
      notes: payload.notes?.trim() || '',
    };

    if (payload.id) {
      const existing = await this.longTaskModel
        .findOne({ id: payload.id })
        .lean();
      if (!existing) throw new NotFoundException('Long task not found.');

      const result = await this.longTaskModel.updateOne(
        { id: payload.id },
        { $set: data },
      );
      if (result.matchedCount === 0) {
        throw new NotFoundException('Long task not found.');
      }
      await this.syncClientProgress(existing, data);
      await this.updateSyncedCount(payload.id, data);
      return { id: payload.id };
    }

    const id = await this.counterService.nextId('long_tasks');
    await this.longTaskModel.create({
      id,
      ...data,
      progress_synced_count: 0,
    });
    await this.syncClientProgress(null, data);
    await this.updateSyncedCount(id, data);
    return { id };
  }

  async delete(id: number): Promise<void> {
    const task = await this.longTaskModel.findOne({ id }).lean();
    if (!task) throw new NotFoundException('Long task not found.');
    await this.syncClientProgress(task, null);

    const result = await this.longTaskModel.deleteOne({ id });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Long task not found.');
    }
  }

  private async syncClientProgress(
    oldTask: Pick<
      LongTask,
      | 'client_id'
      | 'category'
      | 'month'
      | 'completed_count'
      | 'progress_synced_count'
    > | null,
    newTask: Pick<
      LongTask,
      'client_id' | 'category' | 'month' | 'completed_count'
    > | null,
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

    if (oldTask && oldField && !sameAssignment && oldSyncedCount > 0) {
      await this.applyClientProgress(
        oldTask.client_id,
        oldTask.month,
        oldField,
        -oldSyncedCount,
      );
    }

    if (newTask && newField) {
      const amount = sameAssignment
        ? newTask.completed_count - oldSyncedCount
        : newTask.completed_count;
      if (amount !== 0) {
        await this.applyClientProgress(
          newTask.client_id,
          newTask.month,
          newField,
          amount,
        );
      }
    }
  }

  private updateSyncedCount(
    id: number,
    task: Pick<LongTask, 'category' | 'completed_count'>,
  ) {
    const progressField = CATEGORY_TO_PROGRESS_FIELD[task.category];
    return this.longTaskModel.updateOne(
      { id },
      {
        $set: {
          progress_synced_count: progressField ? task.completed_count : 0,
        },
      },
    );
  }

  private async applyClientProgress(
    clientId: number,
    month: string,
    field: string,
    amount: number,
  ): Promise<void> {
    await this.clientsService.ensureClientMonth(clientId, month);
    await this.clientsService.incrementProgressField(
      clientId,
      month,
      field,
      amount,
    );
  }

  private validateProgress(targetCount: number, completedCount: number): void {
    if (completedCount > targetCount) {
      throw new BadRequestException(
        'Completed count cannot exceed the monthly target.',
      );
    }
  }

  private async ensureAssignmentsExist(
    clientId: number,
    employeeId: number,
  ): Promise<void> {
    const [client, employee] = await Promise.all([
      this.clientModel.exists({ id: clientId }),
      this.employeeModel.exists({ id: employeeId }),
    ]);
    if (!client) throw new NotFoundException('Client not found.');
    if (!employee) throw new NotFoundException('Employee not found.');
  }
}
