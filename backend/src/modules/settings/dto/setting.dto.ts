import { IsString } from 'class-validator';

export class SetSettingDto {
  @IsString()
  key: string;

  value: string | number | boolean;
}
