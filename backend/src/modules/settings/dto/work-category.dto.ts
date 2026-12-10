import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateWorkCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  responsibilities: string;
}
