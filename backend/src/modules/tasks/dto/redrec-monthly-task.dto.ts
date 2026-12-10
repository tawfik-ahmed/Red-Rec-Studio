import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SaveRedRecMonthlyTaskDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id?: number;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @IsString()
  @Matches(/^(videos|shooting|content|designs|stories|posts|other|website)$/)
  category: string;

  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month: string;

  @IsString()
  @IsIn(['count', 'percentage'])
  progress_mode: 'count' | 'percentage';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  target_count: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
