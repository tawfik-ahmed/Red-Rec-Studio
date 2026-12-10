import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { ClientsService } from '../clients/clients.service';
import { SaveClientDto } from '../clients/dto/client.dto';
import { PublicUser } from '../auth/auth.service';
import { hasAdminAccess } from '../auth/models/user.schema';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';
import { TranslationService } from '../common/translation.service';
import { Employee, EmployeeDocument } from '../employees/models/employee.schema';
import { CreateTargetClientDto } from './dto/target-client.dto';
import {
  TargetClient,
  TargetClientDocument,
  TargetClientStatus,
} from './models/target-client.schema';

@Injectable()
export class TargetClientsService {
  constructor(
    @InjectModel(TargetClient.name)
    private readonly targetClientModel: Model<TargetClientDocument>,
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    private readonly counterService: CounterService,
    private readonly clientsService: ClientsService,
    private readonly translationService: TranslationService,
  ) {}

  findForUser(user: PublicUser) {
    if (hasAdminAccess(user.role)) {
      return this.targetClientModel.find().sort({ created_at: -1, id: -1 }).lean();
    }

    const employee = user.employee;
    if (!employee) {
      throw new ForbiddenException('Your account is not linked to an employee.');
    }
    return this.targetClientModel
      .find({ submitted_by_employee: new Types.ObjectId(employee.mongoId) })
      .sort({ created_at: -1, id: -1 })
      .lean();
  }

  async create(payload: CreateTargetClientDto, user: PublicUser) {
    const employee = user.employee;
    if (!employee) {
      throw new ForbiddenException('Your account is not linked to an employee.');
    }

    const phone = normalizeEgyptianMobilePhone(payload.phone || '');
    const employeeRecord = await this.employeeModel
      .findById(employee.mongoId)
      .select('name_ar name_en')
      .lean();
    const legacyCategory = payload.category?.trim() || '';
    const legacyCategoryIsArabic = /[\u0600-\u06FF]/.test(legacyCategory);
    const categoryEnglish =
      payload.category_en?.trim() ||
      (!payload.category_ar && !legacyCategoryIsArabic ? legacyCategory : '');
    const categoryArabic =
      payload.category_ar?.trim() ||
      (categoryEnglish
        ? await this.translationService.englishToArabic(categoryEnglish)
        : legacyCategoryIsArabic
          ? legacyCategory
          : '');
    const id = await this.counterService.nextId('target_clients');
    const targetClient = await this.targetClientModel.create({
      id,
      name_ar: payload.name_ar.trim(),
      name_en: payload.name_en?.trim() || '',
      category: categoryEnglish || categoryArabic,
      category_ar: categoryArabic,
      category_en: categoryEnglish,
      phone,
      notes: payload.notes?.trim() || '',
      instagram_url: payload.instagram_url?.trim() || '',
      facebook_url: payload.facebook_url?.trim() || '',
      status: TargetClientStatus.PENDING,
      submitted_by_employee: new Types.ObjectId(employee.mongoId),
      submitted_by_employee_id: employee.id,
      submitted_by_employee_name: employeeRecord?.name_ar || user.displayName,
      submitted_by_employee_name_en: employeeRecord?.name_en || '',
    });

    return targetClient.toObject();
  }

  async approve(id: number, payload: SaveClientDto, month?: string) {
    const targetClient = await this.targetClientModel.findOne({ id }).lean();
    if (!targetClient) throw new NotFoundException('Target client not found.');
    if (targetClient.status !== TargetClientStatus.PENDING) {
      throw new ConflictException('Only pending target clients can be approved.');
    }

    const client = await this.clientsService.saveClient(
      {
        ...payload,
        phone: payload.phone?.trim() || targetClient.phone || '',
        id: null,
      },
      month,
    );

    try {
      const result = await this.targetClientModel.updateOne(
        { id, status: TargetClientStatus.PENDING },
        {
          $set: {
            status: TargetClientStatus.APPROVED,
            client_id: client.id,
            reviewed_at: new Date().toISOString(),
          },
        },
      );
      if (result.matchedCount === 0) {
        throw new ConflictException('Target client has already been reviewed.');
      }
    } catch (error) {
      try {
        await this.clientsService.deleteClient(client.id);
      } catch (cleanupError) {
        const approvalMessage =
          error instanceof Error ? error.message : 'Unknown approval error.';
        const cleanupMessage =
          cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error.';
        throw new InternalServerErrorException(
          `Target approval failed (${approvalMessage}); client cleanup also failed (${cleanupMessage}).`,
        );
      }
      throw error;
    }

    return {
      id,
      status: TargetClientStatus.APPROVED,
      client_id: client.id,
    };
  }

  async decline(id: number) {
    const result = await this.targetClientModel.updateOne(
      { id, status: TargetClientStatus.PENDING },
      {
        $set: {
          status: TargetClientStatus.DECLINED,
          reviewed_at: new Date().toISOString(),
        },
      },
    );
    if (result.matchedCount > 0) return { id, status: TargetClientStatus.DECLINED };

    const targetClient = await this.targetClientModel.findOne({ id }).select('_id').lean();
    if (!targetClient) throw new NotFoundException('Target client not found.');
    throw new ConflictException('Only pending target clients can be declined.');
  }
}
