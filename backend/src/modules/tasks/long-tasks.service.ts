import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { Client, ClientDocument } from '../clients/models/client.schema';
import { Employee, EmployeeDocument } from '../employees/models/employee.schema';
import { SaveLongTaskDto } from './dto/long-task.dto';
import { LongTask, LongTaskDocument } from './models/long-task.schema';

@Injectable()
export class LongTasksService {
  constructor(
    @InjectModel(LongTask.name)
    private readonly longTaskModel: Model<LongTaskDocument>,
    @InjectModel(Client.name)
    private readonly clientModel: Model<ClientDocument>,
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    private readonly counterService: CounterService,
  ) {}

  findForMonth(month: string) {
    return this.longTaskModel.find({ month }).sort({ id: -1 }).lean();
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
      const result = await this.longTaskModel.updateOne(
        { id: payload.id },
        { $set: data },
      );
      if (result.matchedCount === 0) {
        throw new NotFoundException('Long task not found.');
      }
      return { id: payload.id };
    }

    const id = await this.counterService.nextId('long_tasks');
    await this.longTaskModel.create({ id, ...data });
    return { id };
  }

  async delete(id: number): Promise<void> {
    const result = await this.longTaskModel.deleteOne({ id });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Long task not found.');
    }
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
