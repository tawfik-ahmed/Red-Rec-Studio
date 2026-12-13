import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { UserRole } from '../../auth/schemas/user.schema';

export class UpdateOwnEmployeePhoneDto {
  @IsString()
  @MaxLength(32)
  phone: string;
}

export class CreateEmployeeAccountDto {
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  username: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password: string;

  @IsIn([UserRole.ADMIN, UserRole.MEMBER])
  authRole: UserRole.ADMIN | UserRole.MEMBER;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name_ar: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name_en?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  role: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthly_salary: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  responsibilities?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  responsibilities_ar?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  responsibilities_en?: string;
}

export class SaveEmployeeDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  id?: number | null;

  @IsString()
  name_ar: string;

  @IsOptional()
  @IsString()
  name_en?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthly_salary?: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsString()
  responsibilities?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  responsibilities_ar?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  responsibilities_en?: string;

  @IsOptional()
  @IsString()
  avatar_color?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  photo_url?: string;
}

export class UpdateSalaryDto {
  @Type(() => Number)
  @IsNumber()
  employee_id: number;

  @IsOptional()
  @IsString()
  month?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  base_salary: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bonus?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  deduction?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paid_amount?: number;

  @IsOptional()
  @IsString()
  paid_date?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SalaryInstallmentDto)
  payments?: SalaryInstallmentDto[];

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsBoolean()
  sync_base?: boolean;
}

export class SalaryInstallmentDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsString()
  @Matches(/^$|^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
