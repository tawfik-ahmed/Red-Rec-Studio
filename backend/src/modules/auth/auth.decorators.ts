import { SetMetadata } from '@nestjs/common';
import { UserRole } from './schemas/user.schema';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) =>
  SetMetadata(
    ROLES_KEY,
    roles.includes(UserRole.ADMIN) && !roles.includes(UserRole.OWNER)
      ? [...roles, UserRole.OWNER]
      : roles,
  );
