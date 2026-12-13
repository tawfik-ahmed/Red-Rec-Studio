import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Employee } from './schemas/employee.schema';
import {
  EmployeeSalaryInstallment,
  EmployeeSalaryRecord,
} from './schemas/employee-salary-record.schema';
import { AuthService, PublicUser } from '../auth/auth.service';
import { getCurrentMonthKey } from '../common/date.utils';
import { normalizeEgyptianMobilePhone } from '../common/phone.utils';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { MAX_IMAGE_FILE_SIZE_BYTES } from '../uploads/photo.constants';
import {
  CreateEmployeeAccountDto,
  SaveEmployeeDto,
  UpdateSalaryDto,
} from './dto/employee.dto';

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
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(EmployeeSalaryRecord)
    private readonly salaryRepository: Repository<EmployeeSalaryRecord>,
    @InjectRepository(EmployeeSalaryInstallment)
    private readonly installmentRepository: Repository<EmployeeSalaryInstallment>,
    private readonly dataSource: DataSource,
    private readonly cloudinaryService: CloudinaryService,
    private readonly authService: AuthService,
  ) {}

  async ensureEmployeeMonth(
    employeeId: number,
    month: string,
    baseSalary?: number,
  ): Promise<void> {
    if (
      await this.salaryRepository.existsBy({
        employee_id: employeeId,
        month,
      })
    ) {
      return;
    }

    let salary = baseSalary;
    if (salary === undefined) {
      const employee = await this.employeeRepository.findOneBy({
        id: employeeId,
      });
      salary = employee ? employee.monthly_salary : 0;
    }

    try {
      await this.salaryRepository.insert({
        employee_id: employeeId,
        month,
        base_salary: salary || 0,
        bonus: 0,
        deduction: 0,
        paid_amount: 0,
        paid_date: '',
        notes: '',
      });
    } catch (error) {
      if (!this.isDuplicateEntry(error)) throw error;
    }
  }

  findAll() {
    return this.employeeRepository.find({ order: { id: 'ASC' } });
  }

  async findSalaryForMonth(month: string) {
    const records = await this.salaryRepository.find({
      where: { month },
      relations: { installments: true },
    });
    return records.map((record) => this.withPayments(record));
  }

  async findAllSalaryRecords() {
    const records = await this.salaryRepository.find({
      relations: { installments: true },
    });
    return records.map((record) => this.withPayments(record));
  }

  async updateEmployeePhone(id: number, phone: string) {
    const normalizedPhone = normalizeEgyptianMobilePhone(phone);
    const result = await this.employeeRepository.update(
      { id },
      { phone: normalizedPhone },
    );
    if (result.affected === 0) {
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
    const data: Partial<Employee> = {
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
      ...(payload.photo_url !== undefined
        ? { photo_url: payload.photo_url }
        : {}),
    };

    let employeeId: number;
    if (payload.id) {
      employeeId = Number(payload.id);
      if (!(await this.employeeRepository.existsBy({ id: employeeId }))) {
        throw new NotFoundException('Employee not found.');
      }
      await this.employeeRepository.update({ id: employeeId }, data);
      await this.ensureEmployeeMonth(
        employeeId,
        targetMonth,
        data.monthly_salary,
      );
      await this.salaryRepository.update(
        { employee_id: employeeId, month: targetMonth },
        { base_salary: data.monthly_salary || 0 },
      );
      return { id: employeeId };
    }

    const employee = await this.employeeRepository.save(
      this.employeeRepository.create({
        ...data,
        created_at: new Date().toISOString(),
      }),
    );
    employeeId = employee.id;
    await this.ensureEmployeeMonth(
      employeeId,
      targetMonth,
      data.monthly_salary,
    );
    return { id: employeeId };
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
        const updateResult = await this.employeeRepository.update(
          { id: employee.id },
          { photo_url: uploadedPhotoUrl },
        );
        if (updateResult.affected === 0) {
          throw new NotFoundException('Employee not found.');
        }
        photoSaved = true;
      }

      const user = await this.authService.createUser({
        username: payload.username,
        displayName: payload.name_ar,
        password: payload.password,
        role: payload.authRole,
        employee: employee.id,
      });

      return {
        user,
        employee: { ...employee, photo_url: uploadedPhotoUrl },
      };
    } catch (error) {
      try {
        if (uploadedPhotoUrl && !photoSaved) {
          await this.cloudinaryService.deleteImageByUrl(uploadedPhotoUrl);
        }
        const failedEmployee = await this.employeeRepository.findOne({
          where: { id: employee.id },
          select: { id: true, photo_url: true },
        });
        if (failedEmployee) {
          await this.removeEmployeeRecords(
            employee.id,
            failedEmployee.photo_url,
          );
        }
      } catch (cleanupError) {
        const creationMessage =
          error instanceof Error ? error.message : 'Unknown creation error.';
        const cleanupMessage =
          cleanupError instanceof Error
            ? cleanupError.message
            : 'Unknown cleanup error.';
        throw new InternalServerErrorException(
          `Account creation failed (${creationMessage}); employee cleanup also failed (${cleanupMessage}).`,
        );
      }
      throw error;
    }
  }

  async deleteEmployee(id: number, currentUser: PublicUser): Promise<void> {
    const employee = await this.employeeRepository.findOne({
      where: { id },
      select: { id: true, photo_url: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    await this.dataSource.transaction(async (manager) => {
      await this.authService.deleteLinkedUserForEmployee(
        id,
        currentUser,
        manager,
      );
      const result = await manager.delete(Employee, { id });
      if (result.affected === 0) {
        throw new NotFoundException('Employee not found.');
      }
    });
    await this.removeEmployeePhoto(employee.photo_url);
  }

  private async removeEmployeeRecords(
    id: number,
    photoUrl?: string,
  ): Promise<void> {
    const result = await this.dataSource.manager.delete(Employee, { id });
    if (result.affected === 0) {
      throw new NotFoundException('Employee not found.');
    }

    await this.removeEmployeePhoto(photoUrl);
  }

  private async removeEmployeePhoto(photoUrl?: string): Promise<void> {
    if (!photoUrl) return;
    try {
      await this.cloudinaryService.deleteImageByUrl(photoUrl);
    } catch (error) {
      this.logger.warn(
        'Employee was deleted, but photo cleanup failed.',
        error instanceof Error ? error.stack : String(error),
      );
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

    await this.dataSource.transaction(async (manager) => {
      const salary = await manager.findOneBy(EmployeeSalaryRecord, {
        employee_id: employeeId,
        month,
      });
      if (!salary) {
        throw new NotFoundException('Salary record not found.');
      }
      await manager.update(
        EmployeeSalaryRecord,
        { id: salary.id },
        {
          base_salary: Number(payload.base_salary || 0),
          bonus: Number(payload.bonus || 0),
          deduction: Number(payload.deduction || 0),
          paid_amount: payments
            ? payments.reduce((total, payment) => total + payment.amount, 0)
            : Number(payload.paid_amount || 0),
          paid_date: paidDate,
          notes: payload.notes || '',
        },
      );

      if (payments !== undefined) {
        await manager.delete(EmployeeSalaryInstallment, {
          salary_record_id: salary.id,
        });
        if (payments.length > 0) {
          await manager.insert(
            EmployeeSalaryInstallment,
            payments.map((payment) => ({
              ...payment,
              salary_record_id: salary.id,
            })),
          );
        }
      }

      if (payload.sync_base) {
        const result = await manager.update(
          Employee,
          { id: employeeId },
          { monthly_salary: Number(payload.base_salary || 0) },
        );
        if (result.affected === 0) {
          throw new NotFoundException('Employee not found.');
        }
      }
    });
    return { ok: true };
  }

  private withPayments(record: EmployeeSalaryRecord) {
    const { installments, ...salaryRecord } = record;
    return {
      ...salaryRecord,
      payments: installments.map(({ amount, date, notes }) => ({
        amount,
        date,
        notes,
      })),
    };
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
