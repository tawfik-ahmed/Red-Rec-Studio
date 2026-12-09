import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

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
  notes?: string;
}
