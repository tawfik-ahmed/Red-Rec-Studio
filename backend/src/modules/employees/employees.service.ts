import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CounterService } from '../common/counter.service';
import { getCurrentMonthKey } from '../common/date.utils';
import { Task, TaskDocument } from '../tasks/models/task.schema';
import { LongTask, LongTaskDocument } from '../tasks/models/long-task.schema';
import {
  CreateEmployeeAccountDto,
  SaveEmployeeDto,
  UpdateSalaryDto,
} from './dto/employee.dto';
import {
  EmployeeSalaryRecord,
  EmployeeSalaryRecordDocument,
} from './models/employee-salary-record.schema';
import { Employee, EmployeeDocument } from './models/employee.schema';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { AuthService, PublicUser } from '../auth/auth.service';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';
import { MAX_IMAGE_FILE_SIZE_BYTES } from '../uploads/photo.constants';

const ALLOWED_EMPLOYEE_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

@Injectable()
export class EmployeesService {
  private readonly logger = new Logger(EmployeesService.name);

  constructor(
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    @InjectModel(EmployeeSalaryRecord.name)
    private readonly salaryModel: Model<EmployeeSalaryRecordDocument>,
    @InjectModel(Task.name) private readonly taskModel: Model<TaskDocument>,
    @InjectModel(LongTask.name)
    private readonly longTaskModel: Model<LongTaskDocument>,
    private readonly counterService: CounterService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly authService: AuthService,
  ) {}

  async ensureEmployeeMonth(
    employeeId: number,
    month: string,
    baseSalary?: number,
  ): Promise<void> {
    const existing = await this.salaryModel
      .findOne({ employee_id: employeeId, month })
      .lean();
    if (existing) return;

    let salary = baseSalary;
    if (salary === undefined) {
      const employee = await this.employeeModel.findOne({ id: employeeId }).lean();
      salary = employee ? employee.monthly_salary : 0;
    }

    const id = await this.counterService.nextId('employee_salary_records');
    try {
      await this.salaryModel.create({
        id,
        employee_id: employeeId,
        month,
        base_salary: salary || 0,
        bonus: 0,
        deduction: 0,
        paid_amount: 0,
        paid_date: '',
        payments: [],
        notes: '',
      });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
  }

  findAll() {
    return this.employeeModel.find().sort({ id: 1 }).lean();
  }

  findSalaryForMonth(month: string) {
    return this.salaryModel.find({ month }).lean();
  }

  findAllSalaryRecords() {
    return this.salaryModel.find().lean();
  }

  async updateEmployeePhone(id: number, phone: string) {
    const normalizedPhone = normalizeEgyptianMobilePhone(phone);
    const result = await this.employeeModel.updateOne(
      { id },
      { $set: { phone: normalizedPhone } },
    );
    if (result.matchedCount === 0) {
      throw new NotFoundException('Employee not found.');
    }
    return { id, phone: normalizedPhone };
  }

  async saveEmployee(payload: SaveEmployeeDto, month?: string) {
    const targetMonth = month || getCurrentMonthKey();
    const phone = normalizeEgyptianMobilePhone(payload.phone || '');
    const legacyResponsibilities = payload.responsibilities?.trim() || '';
    const legacyResponsibilitiesIsArabic =
      /[\u0600-\u06FF]/.test(legacyResponsibilities);
    const responsibilitiesEnglish =
      payload.responsibilities_en?.trim() ||
      (!payload.responsibilities_ar && !legacyResponsibilitiesIsArabic
        ? legacyResponsibilities
        : '');
    const responsibilitiesArabic =
      payload.responsibilities_ar?.trim() ||
      (!responsibilitiesEnglish && legacyResponsibilitiesIsArabic
        ? legacyResponsibilities
        : '');
    const data = {
      name_ar: payload.name_ar,
      name_en: payload.name_en || '',
      role: payload.role || '',
      monthly_salary: Number(payload.monthly_salary || 0),
      phone,
      responsibilities: responsibilitiesEnglish || responsibilitiesArabic,
      responsibilities_ar: responsibilitiesArabic,
      responsibilities_en: responsibilitiesEnglish,
      avatar_color: payload.avatar_color || '#EF0606',
      status: payload.status || 'active',
      ...(payload.photo_url !== undefined ? { photo_url: payload.photo_url } : {}),
    };

    const id = payload.id
      ? Number(payload.id)
      : await this.counterService.nextId('employees');
    if (payload.id) {
      const existingEmployee = await this.employeeModel
        .findOne({ id })
        .select('_id')
        .lean();
      if (!existingEmployee) throw new NotFoundException('Employee not found.');
      await this.employeeModel.updateOne({ id }, { $set: data });
      await this.ensureEmployeeMonth(id, targetMonth, data.monthly_salary);
      await this.salaryModel.updateOne(
        { employee_id: id, month: targetMonth },
        { $set: { base_salary: data.monthly_salary } },
      );
      return { id, mongoId: String(existingEmployee._id) };
    } else {
      const employee = await this.employeeModel.create({ id, ...data });
      await this.ensureEmployeeMonth(id, targetMonth, data.monthly_salary);
      return { id, mongoId: String(employee._id) };
    }
  }

  async createWithAccount(
    payload: CreateEmployeeAccountDto,
    file?: Express.Multer.File,
    month?: string,
  ) {
    if (file) {
      if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
        throw new BadRequestException('Photo must be 1 MB or smaller.');
      }
      if (!ALLOWED_EMPLOYEE_IMAGE_TYPES.has(file.mimetype)) {
        throw new BadRequestException(
          'Only PNG, JPEG, WebP, or SVG images are allowed.',
        );
      }
    }

    const employee = await this.saveEmployee(
      {
        name_ar: payload.name_ar,
        name_en: payload.name_en,
        role: payload.role,
        monthly_salary: payload.monthly_salary,
        phone: payload.phone,
        responsibilities: payload.responsibilities,
        responsibilities_ar: payload.responsibilities_ar,
        responsibilities_en: payload.responsibilities_en,
      },
      month,
    );

    let uploadedPhotoUrl = '';
    let photoSaved = false;
    try {
      if (file) {
        const uploaded = await this.cloudinaryService.uploadImage(
          file.buffer,
          'redrec/uploads/employees',
          `employee-${employee.id}`,
        );
        uploadedPhotoUrl = uploaded.url;
        const updateResult = await this.employeeModel.updateOne(
          { id: employee.id },
          { $set: { photo_url: uploadedPhotoUrl } },
        );
        if (updateResult.matchedCount === 0) {
          throw new NotFoundException('Employee not found.');
        }
        photoSaved = true;
      }

      const user = await this.authService.createUser({
        username: payload.username,
        displayName: payload.name_ar,
        password: payload.password,
        role: payload.authRole,
        employee: employee.mongoId,
      });

      return { user, employee: { ...employee, photo_url: uploadedPhotoUrl } };
    } catch (error) {
      try {
        if (uploadedPhotoUrl && !photoSaved) {
          await this.cloudinaryService.deleteImageByUrl(uploadedPhotoUrl);
        }
        const failedEmployee = await this.employeeModel
          .findOne({ id: employee.id })
          .select('photo_url')
          .lean();
        if (failedEmployee) {
          await this.removeEmployeeRecords(employee.id, failedEmployee.photo_url);
        }
      } catch (cleanupError) {
        const creationMessage =
          error instanceof Error ? error.message : 'Unknown creation error.';
        const cleanupMessage =
          cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error.';
        throw new InternalServerErrorException(
          `Account creation failed (${creationMessage}); employee cleanup also failed (${cleanupMessage}).`,
        );
      }
      throw error;
    }
  }

  async deleteEmployee(id: number, currentUser: PublicUser): Promise<void> {
    const employee = await this.employeeModel
      .findOne({ id })
      .select('_id photo_url')
      .lean();
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    await this.authService.deleteLinkedUserForEmployee(
      String(employee._id),
      currentUser,
    );
    await this.removeEmployeeRecords(id, employee.photo_url);
  }

  private async removeEmployeeRecords(
    id: number,
    photoUrl?: string,
  ): Promise<void> {
    const [deleteResult] = await Promise.all([
      this.employeeModel.deleteOne({ id }),
      this.salaryModel.deleteMany({ employee_id: id }),
      this.taskModel.updateMany({ employee_id: id }, { $set: { employee_id: null } }),
      this.longTaskModel.deleteMany({ employee_id: id }),
    ]);
    if (deleteResult.deletedCount === 0) {
      throw new NotFoundException('Employee not found.');
    }

    if (photoUrl) {
      try {
        await this.cloudinaryService.deleteImageByUrl(photoUrl);
      } catch (error) {
        this.logger.warn(
          'Employee was deleted, but photo cleanup failed.',
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async updateSalary(payload: UpdateSalaryDto) {
    const month = payload.month || getCurrentMonthKey();
    const employeeId = Number(payload.employee_id);
    await this.ensureEmployeeMonth(employeeId, month);
    const payments = payload.payments?.map((payment) => ({
      amount: Number(payment.amount),
      date: payment.date,
      notes: payment.notes?.trim() || '',
    }));
    const paidDate = payments
      ? payments.map((payment) => payment.date).sort().pop() || ''
      : payload.paid_date || '';
    await this.salaryModel.updateOne(
      { employee_id: employeeId, month },
      {
        $set: {
          base_salary: Number(payload.base_salary || 0),
          bonus: Number(payload.bonus || 0),
          deduction: Number(payload.deduction || 0),
          paid_amount: payments
            ? payments.reduce((total, payment) => total + payment.amount, 0)
            : Number(payload.paid_amount || 0),
          paid_date: paidDate,
          ...(payments !== undefined ? { payments } : {}),
          notes: payload.notes || '',
        },
      },
    );
    if (payload.sync_base) {
      await this.employeeModel.updateOne(
        { id: employeeId },
        { $set: { monthly_salary: Number(payload.base_salary || 0) } },
      );
    }
    return { ok: true };
  }
}
