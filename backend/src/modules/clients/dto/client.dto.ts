import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';

export class SaveClientDto {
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
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category_ar?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category_en?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthly_fee?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_videos?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_shooting?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_content?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_designs?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_stories?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  pkg_posts?: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  logo_url?: string;
}

export class UpdateProgressDto {
  @IsString()
  month: string;

  @IsString()
  field: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value: number;
}

export class AddPaymentDto {
  @Type(() => Number)
  @IsNumber()
  client_id: number;

  @IsOptional()
  @IsString()
  month?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount: number;

  @IsOptional()
  @IsString()
  payment_date?: string;

  @IsOptional()
  @IsString()
  method?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
