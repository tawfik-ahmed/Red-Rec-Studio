import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  In,
  Not,
  Repository,
} from 'typeorm';
import { Client } from './schemas/client.schema';
import { ClientMonthlyProgress } from './schemas/client-monthly-progress.schema';
import { ClientPayment } from './schemas/client-payment.schema';
import { getCurrentMonthKey } from '../common/date.utils';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { AddPaymentDto, SaveClientDto, UpdateProgressDto } from './dto/client.dto';
import { CATEGORY_TO_PROGRESS_FIELD } from '../tasks/task.constants';

const PACKAGE_FIELD_BY_PROGRESS_FIELD: Record<string, keyof Client> = {
  done_videos: 'pkg_videos',
  done_shooting: 'pkg_shooting',
  done_content: 'pkg_content',
  done_designs: 'pkg_designs',
  done_stories: 'pkg_stories',
  done_posts: 'pkg_posts',
};

@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);

  constructor(
    @InjectRepository(Client)
    private readonly clientRepository: Repository<Client>,
    @InjectRepository(ClientMonthlyProgress)
    private readonly progressRepository: Repository<ClientMonthlyProgress>,
    @InjectRepository(ClientPayment)
    private readonly paymentRepository: Repository<ClientPayment>,
    private readonly dataSource: DataSource,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async ensureClientMonth(
    clientId: number,
    month: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repository =
      manager?.getRepository(ClientMonthlyProgress) || this.progressRepository;
    if (await repository.existsBy({ client_id: clientId, month })) {
      return;
    }

    try {
      await repository.insert({
        client_id: clientId,
        month,
        done_videos: 0,
        done_shooting: 0,
        done_content: 0,
        done_designs: 0,
        done_stories: 0,
        done_posts: 0,
        custom_fee: null,
      });
    } catch (error) {
      if (!this.isDuplicateEntry(error)) throw error;
    }
  }

  async incrementProgressField(
    clientId: number,
    month: string,
    field: string,
    amount: number,
    manager?: EntityManager,
  ): Promise<void> {
    const packageField = PACKAGE_FIELD_BY_PROGRESS_FIELD[field];
    if (!packageField) {
      throw new BadRequestException('Invalid progress field');
    }
    const clientRepository =
      manager?.getRepository(Client) || this.clientRepository;
    const progressRepository =
      manager?.getRepository(ClientMonthlyProgress) || this.progressRepository;
    const client = await clientRepository.findOneBy({ id: clientId });
    if (!client) throw new NotFoundException('Client not found.');
    const target = Math.max(0, Number(client[packageField] || 0));
    const safeField = `\`${field}\``;

    await progressRepository
      .createQueryBuilder()
      .update(ClientMonthlyProgress)
      .set({
        [field]: () =>
          `LEAST(:target, GREATEST(0, COALESCE(${safeField}, 0) + :amount))`,
      })
      .where('client_id = :clientId AND month = :month', {
        clientId,
        month,
        target,
        amount,
      })
      .execute();
  }

  decrementProgressField(
    clientId: number,
    month: string,
    field: string,
    manager?: EntityManager,
  ): Promise<void> {
    return this.incrementProgressField(clientId, month, field, -1, manager);
  }

  findAll() {
    return this.clientRepository.find({ order: { id: 'ASC' } });
  }

  findProgressForMonth(month: string) {
    return this.progressRepository.findBy({ month });
  }

  findPaymentsForMonth(month: string) {
    return this.paymentRepository.find({
      where: { month },
      order: { payment_date: 'DESC', id: 'DESC' },
    });
  }

  findProgressForMonths(months: string[]) {
    if (months.length === 0) return Promise.resolve([]);
    return this.progressRepository.findBy({ month: In(months) });
  }

  findPaymentsForMonths(months: string[]) {
    if (months.length === 0) return Promise.resolve([]);
    return this.paymentRepository.findBy({ month: In(months) });
  }

  findActiveFees() {
    return this.clientRepository.find({
      where: { status: 'active' },
      select: { id: true, monthly_fee: true },
    });
  }

  async assertPhoneAvailable(
    phone: string,
    excludeId?: number,
    manager?: EntityManager,
  ): Promise<void> {
    const normalizedPhone = normalizeEgyptianMobilePhone(phone);
    const repository = manager?.getRepository(Client) || this.clientRepository;
    if (
      normalizedPhone &&
      (await repository.exists({
        where: {
          phone: normalizedPhone,
          ...(excludeId ? { id: Not(excludeId) } : {}),
        },
      }))
    ) {
      throw new ConflictException(
        'A client with this phone number already exists.',
      );
    }
  }

  findAllProgress() {
    return this.progressRepository.find();
  }

  findAllPayments() {
    return this.paymentRepository.find();
  }

  async saveClient(
    payload: SaveClientDto,
    month?: string,
    manager?: EntityManager,
  ) {
    const targetMonth = month || getCurrentMonthKey();
    const phone = normalizeEgyptianMobilePhone(payload.phone || '');
    await this.assertPhoneAvailable(
      phone,
      payload.id ? Number(payload.id) : undefined,
      manager,
    );
    const legacyCategory = payload.category?.trim() || '';
    const legacyCategoryIsArabic = /[\u0600-\u06FF]/.test(legacyCategory);
    const categoryEnglish =
      payload.category_en?.trim() ||
      (!payload.category_ar && !legacyCategoryIsArabic ? legacyCategory : '');
    const categoryArabic =
      payload.category_ar?.trim() ||
      (!categoryEnglish && legacyCategoryIsArabic ? legacyCategory : '');
    const data: Partial<Client> = {
      name_ar: payload.name_ar,
      name_en: payload.name_en || '',
      category: categoryEnglish || categoryArabic,
      category_ar: categoryArabic,
      category_en: categoryEnglish,
      phone,
      monthly_fee: Number(payload.monthly_fee || 0),
      pkg_videos: Number(payload.pkg_videos || 0),
      pkg_shooting: Number(payload.pkg_shooting || 0),
      pkg_content: Number(payload.pkg_content || 0),
      pkg_designs: Number(payload.pkg_designs || 0),
      pkg_stories: Number(payload.pkg_stories || 0),
      pkg_posts: Number(payload.pkg_posts || 0),
      status: payload.status || 'active',
      notes: payload.notes || '',
      ...(payload.logo_url !== undefined ? { logo_url: payload.logo_url } : {}),
    };

    let id: number;
    const repository = manager?.getRepository(Client) || this.clientRepository;
    if (payload.id) {
      id = Number(payload.id);
      await repository.update({ id }, data);
    } else {
      const client = await repository.save(
        repository.create({
          ...data,
          created_at: new Date().toISOString(),
        }),
      );
      id = client.id;
    }
    await this.ensureClientMonth(id, targetMonth, manager);
    return { id };
  }

  async deleteClient(id: number): Promise<void> {
    const client = await this.clientRepository.findOneBy({ id });
    if (!client) throw new NotFoundException('Client not found.');

    await this.dataSource.transaction(async (manager) => {
      const result = await manager.delete(Client, { id });
      if (result.affected === 0) {
        throw new NotFoundException('Client not found.');
      }
    });

    if (client.logo_url) {
      try {
        await this.cloudinaryService.deleteImageByUrl(client.logo_url);
      } catch (error) {
        this.logger.warn(
          'Client was deleted, but logo cleanup failed.',
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async updateProgress(clientId: number, dto: UpdateProgressDto) {
    const packageField = PACKAGE_FIELD_BY_PROGRESS_FIELD[dto.field];
    if (
      !packageField ||
      !new Set(Object.values(CATEGORY_TO_PROGRESS_FIELD)).has(dto.field)
    ) {
      throw new BadRequestException('Invalid progress field');
    }
    const client = await this.clientRepository.findOneBy({ id: clientId });
    if (!client) throw new NotFoundException('Client not found.');
    const target = Math.max(0, Number(client[packageField] || 0));
    await this.ensureClientMonth(clientId, dto.month);
    await this.progressRepository.update(
      { client_id: clientId, month: dto.month },
      { [dto.field]: Math.min(target, Math.max(0, Number(dto.value || 0))) },
    );
    return { ok: true };
  }

  async addPayment(payload: AddPaymentDto) {
    const month = payload.month || getCurrentMonthKey();
    const clientId = Number(payload.client_id);
    if (!(await this.clientRepository.existsBy({ id: clientId }))) {
      throw new NotFoundException('Client not found.');
    }
    const payment = await this.paymentRepository.save(
      this.paymentRepository.create({
        client_id: clientId,
        month,
        amount: Number(payload.amount || 0),
        payment_date:
          payload.payment_date || new Date().toISOString().slice(0, 10),
        method: payload.method || 'InstaPay',
        notes: payload.notes || '',
        created_at: new Date().toISOString(),
      }),
    );
    return { id: payment.id };
  }

  async deletePayment(paymentId: number): Promise<void> {
    await this.paymentRepository.delete({ id: paymentId });
  }

  private isDuplicateEntry(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ER_DUP_ENTRY'
    );
  }
}
