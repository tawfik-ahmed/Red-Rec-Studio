import {
  IsEnum,
  IsIn,
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../models/user.schema';

export class LoginDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  username: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class CreateUserDto {
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  username: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayName?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password: string;

  @IsEnum(UserRole)
  role: UserRole;

  @IsMongoId()
  employee: string;
}

export class UpdateUserRoleDto {
  @IsIn([UserRole.ADMIN, UserRole.MEMBER, UserRole.OWNER])
  role: UserRole.ADMIN | UserRole.MEMBER | UserRole.OWNER;
}

export class UpdateUserActiveDto {
  @IsBoolean()
  isActive: boolean;
}
