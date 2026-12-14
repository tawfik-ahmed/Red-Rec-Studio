import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SaveLongTaskDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id?: number;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  client_id: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  employee_id: number;

  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month: string;

  @IsString()
  @Matches(/^(videos|shooting|content|designs|stories|posts|other|website)$/)
  category: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  target_count: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  extra_count?: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  completed_count: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
