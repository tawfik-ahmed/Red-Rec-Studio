import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { getCurrentMonthKey } from '../common/date.utils';
import {
  ClientMonthlyProgress,
  ClientMonthlyProgressDocument,
} from './models/client-monthly-progress.schema';
import { ClientPayment, ClientPaymentDocument } from './models/client-payment.schema';
import { Client, ClientDocument } from './models/client.schema';
import { Task, TaskDocument } from '../tasks/models/task.schema';
import { LongTask, LongTaskDocument } from '../tasks/models/long-task.schema';
import {
  AddPaymentDto,
  SaveClientDto,
  UpdateProgressDto,
} from './dto/client.dto';
import { CATEGORY_TO_PROGRESS_FIELD } from '../tasks/task.constants';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';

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
    @InjectModel(Client.name) private readonly clientModel: Model<ClientDocument>,
    @InjectModel(ClientMonthlyProgress.name)
    private readonly progressModel: Model<ClientMonthlyProgressDocument>,
    @InjectModel(ClientPayment.name)
    private readonly paymentModel: Model<ClientPaymentDocument>,
    @InjectModel(Task.name) private readonly taskModel: Model<TaskDocument>,
    @InjectModel(LongTask.name)
    private readonly longTaskModel: Model<LongTaskDocument>,
    private readonly counterService: CounterService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async ensureClientMonth(clientId: number, month: string): Promise<void> {
    const existing = await this.progressModel
      .findOne({ client_id: clientId, month })
      .lean();
    if (existing) return;

    const id = await this.counterService.nextId('client_monthly_progress');
    try {
      await this.progressModel.create({
        id,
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
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
  }

  async incrementProgressField(
    clientId: number,
    month: string,
    field: string,
    amount: number,
  ): Promise<void> {
    const packageField = PACKAGE_FIELD_BY_PROGRESS_FIELD[field];
    if (!packageField) {
      throw new BadRequestException('Invalid progress field');
    }
    const client = await this.clientModel.findOne({ id: clientId }).lean();
    if (!client) throw new NotFoundException('Client not found.');
    const target = Math.max(0, Number(client[packageField] || 0));

    await this.progressModel.updateOne(
      { client_id: clientId, month },
      [
        {
          $set: {
            [field]: {
              $min: [
                target,
                {
                  $max: [
                    0,
                    { $add: [{ $ifNull: [`$${field}`, 0] }, amount] },
                  ],
                },
              ],
            },
          },
        },
      ],
      { updatePipeline: true },
    );
  }

  decrementProgressField(
    clientId: number,
    month: string,
    field: string,
  ): Promise<void> {
    return this.incrementProgressField(clientId, month, field, -1);
  }

  async findAll() {
    return this.clientModel
      .find({}, { logo_path: 0, logo_data_url: 0 })
      .sort({ id: 1 })
      .lean();
  }

  findProgressForMonth(month: string) {
    return this.progressModel.find({ month }).lean();
  }

  findPaymentsForMonth(month: string) {
    return this.paymentModel
      .find({ month })
      .sort({ payment_date: -1, id: -1 })
      .lean();
  }

  findProgressForMonths(months: string[]) {
    return this.progressModel.find({ month: { $in: months } }).lean();
  }

  findPaymentsForMonths(months: string[]) {
    return this.paymentModel.find({ month: { $in: months } }).lean();
  }

  findActiveFees() {
    return this.clientModel
      .find({ status: 'active' }, { monthly_fee: 1 })
      .lean();
  }

  async assertPhoneAvailable(phone: string, excludeId?: number): Promise<void> {
    const normalizedPhone = normalizeEgyptianMobilePhone(phone);
    if (
      normalizedPhone &&
      await this.clientModel.exists({
        phone: normalizedPhone,
        ...(excludeId ? { id: { $ne: excludeId } } : {}),
      })
    ) {
      throw new ConflictException('A client with this phone number already exists.');
    }
  }

  findAllProgress() {
    return this.progressModel.find().lean();
  }

  findAllPayments() {
    return this.paymentModel.find().lean();
  }

  async saveClient(payload: SaveClientDto, month?: string) {
    const targetMonth = month || getCurrentMonthKey();
    const phone = normalizeEgyptianMobilePhone(payload.phone || '');
    await this.assertPhoneAvailable(phone, payload.id ? Number(payload.id) : undefined);
    const legacyCategory = payload.category?.trim() || '';
    const legacyCategoryIsArabic = /[\u0600-\u06FF]/.test(legacyCategory);
    const categoryEnglish =
      payload.category_en?.trim() ||
      (!payload.category_ar && !legacyCategoryIsArabic ? legacyCategory : '');
    const categoryArabic =
      payload.category_ar?.trim() ||
      (!categoryEnglish && legacyCategoryIsArabic ? legacyCategory : '');
    const data = {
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

    const id = payload.id
      ? Number(payload.id)
      : await this.counterService.nextId('clients');
    if (payload.id) {
      await this.clientModel.updateOne({ id }, { $set: data });
    } else {
      await this.clientModel.create({ id, ...data });
    }
    await this.ensureClientMonth(id, targetMonth);
    return { id };
  }

  async deleteClient(id: number): Promise<void> {
    const client = await this.clientModel
      .findOneAndDelete({ id })
      .select('logo_url')
      .lean();
    if (!client) {
      throw new NotFoundException('Client not found.');
    }

    await Promise.all([
      this.progressModel.deleteMany({ client_id: id }),
      this.paymentModel.deleteMany({ client_id: id }),
      this.longTaskModel.deleteMany({ client_id: id }),
      this.taskModel.updateMany({ client_id: id }, { $set: { client_id: null } }),
    ]);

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
    const client = await this.clientModel.findOne({ id: clientId }).lean();
    if (!client) throw new NotFoundException('Client not found.');
    const target = Math.max(0, Number(client[packageField] || 0));
    await this.ensureClientMonth(clientId, dto.month);
    await this.progressModel.updateOne(
      { client_id: clientId, month: dto.month },
      {
        $set: {
          [dto.field]: Math.min(target, Math.max(0, Number(dto.value || 0))),
        },
      },
    );
    return { ok: true };
  }

  async addPayment(payload: AddPaymentDto) {
    const month = payload.month || getCurrentMonthKey();
    const id = await this.counterService.nextId('client_payments');
    await this.paymentModel.create({
      id,
      client_id: Number(payload.client_id),
      month,
      amount: Number(payload.amount || 0),
      payment_date: payload.payment_date || new Date().toISOString().slice(0, 10),
      method: payload.method || 'InstaPay',
      notes: payload.notes || '',
    });
    return { id };
  }

  async deletePayment(paymentId: number): Promise<void> {
    await this.paymentModel.deleteOne({ id: paymentId });
  }
}
