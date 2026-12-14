import { Type } from 'class-transformer';
import { IsIn, IsInt, Min } from 'class-validator';

export class MarkTaskNotificationReadDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  taskId: number;

  @IsIn(['weekly', 'single', 'extra', 'monthly', 'redrec'])
  taskType: 'weekly' | 'single' | 'extra' | 'monthly' | 'redrec';
}
