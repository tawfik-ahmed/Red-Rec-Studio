import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthService, PublicUser } from './auth.service';
import { IS_PUBLIC_KEY, ROLES_KEY } from './auth.decorators';
import { hasAdminAccess, UserRole } from './schemas/user.schema';

export interface AuthenticatedRequest extends Request {
  user: PublicUser;
}

const SESSION_COOKIE_NAME = 'redrec_session';

function getSessionCookie(request: Request): string {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return '';

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() === SESSION_COOKIE_NAME) {
      return cookie.slice(separator + 1).trim();
    }
  }
  return '';
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = getSessionCookie(request);
    const user = await this.authService.getUserFromToken(token);
    if (!user) throw new UnauthorizedException('Authentication required.');
    request.user = user;

    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const hasRequiredRole =
      !roles?.length ||
      roles.includes(user.role) ||
      (hasAdminAccess(user.role) && roles.includes(UserRole.ADMIN));
    if (!hasRequiredRole) {
      throw new ForbiddenException('You do not have permission to perform this action.');
    }
    return true;
  }
}
