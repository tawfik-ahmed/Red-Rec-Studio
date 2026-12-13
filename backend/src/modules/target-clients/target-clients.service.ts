import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Employee } from '../employees/schemas/employee.schema';
import {
  TargetClient,
  TargetClientStatus,
} from './schemas/target-client.schema';
import { PublicUser } from '../auth/auth.service';
import { ClientsService } from '../clients/clients.service';
import { SaveClientDto } from '../clients/dto/client.dto';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';
import { CreateTargetClientDto } from './dto/target-client.dto';

@Injectable()
export class TargetClientsService {
  constructor(
    @InjectRepository(TargetClient)
    private readonly targetClientRepository: Repository<TargetClient>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly clientsService: ClientsService,
    private readonly dataSource: DataSource,
  ) {}

  findForUser(_user: PublicUser) {
    return this.targetClientRepository.find({
      order: { created_at: 'DESC', id: 'DESC' },
    });
  }

  async create(payload: CreateTargetClientDto, user: PublicUser) {
    const employee = user.employee;
    if (!employee) {
      throw new ForbiddenException('Your account is not linked to an employee.');
    }

    const phone = normalizeEgyptianMobilePhone(payload.phone || '');
    const employeeRecord = await this.employeeRepository.findOne({
      where: { id: employee.id },
      select: { id: true, name_ar: true, name_en: true },
    });
    const legacyCategory = payload.category?.trim() || '';
    const legacyCategoryIsArabic = /[\u0600-\u06FF]/.test(legacyCategory);
    const categoryEnglish =
      payload.category_en?.trim() ||
      (!payload.category_ar && !legacyCategoryIsArabic ? legacyCategory : '');
    const categoryArabic =
      payload.category_ar?.trim() ||
      (!categoryEnglish && legacyCategoryIsArabic ? legacyCategory : '');
    const targetClient = await this.targetClientRepository.save(
      this.targetClientRepository.create({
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
        submitted_by_employee: employee.id,
        submitted_by_employee_id: employee.id,
        submitted_by_employee_name: employeeRecord?.name_ar || user.displayName,
        submitted_by_employee_name_en: employeeRecord?.name_en || '',
        client_id: null,
        created_at: new Date().toISOString(),
        reviewed_at: '',
      }),
    );
    return targetClient;
  }

  async approve(id: number, payload: SaveClientDto, month?: string) {
    return this.dataSource.transaction(async (manager) => {
      const targetClient = await manager.findOneBy(TargetClient, { id });
      if (!targetClient) {
        throw new NotFoundException('Target client not found.');
      }
      if (targetClient.status !== TargetClientStatus.PENDING) {
        throw new ConflictException(
          'Only pending target clients can be approved.',
        );
      }

      const client = await this.clientsService.saveClient(
        {
          ...payload,
          phone: payload.phone?.trim() || targetClient.phone || '',
          id: null,
        },
        month,
        manager,
      );
      const result = await manager.update(
        TargetClient,
        { id, status: TargetClientStatus.PENDING },
        {
          status: TargetClientStatus.APPROVED,
          client_id: client.id,
          reviewed_at: new Date().toISOString(),
        },
      );
      if (result.affected === 0) {
        throw new ConflictException('Target client has already been reviewed.');
      }

      return {
        id,
        status: TargetClientStatus.APPROVED,
        client_id: client.id,
      };
    });
  }

  async decline(id: number) {
    const result = await this.targetClientRepository.update(
      { id, status: TargetClientStatus.PENDING },
      {
        status: TargetClientStatus.DECLINED,
        reviewed_at: new Date().toISOString(),
      },
    );
    if (result.affected && result.affected > 0) {
      return { id, status: TargetClientStatus.DECLINED };
    }

    const targetClient = await this.targetClientRepository.findOneBy({ id });
    if (!targetClient) throw new NotFoundException('Target client not found.');
    throw new ConflictException(
      'Only pending target clients can be declined.',
    );
  }
}
