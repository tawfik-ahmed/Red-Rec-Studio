import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class SaveTaskDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  id?: number | null;

  @IsString()
  title: string;

  @IsOptional()
  client_id?: number | string | null;

  @IsOptional()
  employee_id?: number | string | null;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  month?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @IsString()
  due_date?: string;

  @IsOptional()
  @IsString()
  start_date?: string;

  @IsOptional()
  @IsString()
  end_date?: string;

  @IsOptional()
  @IsIn(['weekly', 'single', 'extra'])
  task_type?: 'weekly' | 'single' | 'extra';

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 1 || value === '1') return true;
    if (value === 0 || value === '0') return false;
    return value;
  })
  @IsBoolean()
  is_additional?: boolean;

}
