import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateTargetClientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  @Matches(/\S/)
  name_ar: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name_en?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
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
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  instagram_url?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  facebook_url?: string;
}
