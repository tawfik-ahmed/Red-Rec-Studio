import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ConfigService } from "@nestjs/config";
import { Request, Response } from "express";
import { AuthenticatedRequest } from "./auth.guard";
import { AuthService } from "./auth.service";
import { Public, Roles } from "./auth.decorators";
import {
  ChangeOwnPasswordDto,
  LoginDto,
  SetUserPasswordDto,
  UpdateUserActiveDto,
  UpdateUserRoleDto,
} from "./dto/auth.dto";
import { UserRole } from './schemas/user.schema';

@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post("login")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
    @Req() request: Request,
  ) {
    try {
      const { accessToken, user } = await this.authService.login(body);
      response.cookie(
        "redrec_session",
        accessToken,
        this.sessionCookieOptions(),
      );
      return user;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this.logger.warn(`Failed login attempt from ${request.ip}`);
      }
      throw error;
    }
  }

  @Public()
  @Post("logout")
  logout(@Res({ passthrough: true }) response: Response) {
    const { maxAge, ...cookieOptions } = this.sessionCookieOptions();
    response.clearCookie("redrec_session", cookieOptions);
    return { ok: true };
  }

  @Get("me")
  currentUser(@Req() request: AuthenticatedRequest) {
    return request.user;
  }

  @Patch("password")
  changeOwnPassword(
    @Req() request: AuthenticatedRequest,
    @Body() body: ChangeOwnPasswordDto,
  ) {
    return this.authService.changeOwnPassword(request.user, body);
  }

  @Roles(UserRole.ADMIN)
  @Get("users")
  listUsers() {
    return this.authService.listUsers();
  }

  @Roles(UserRole.ADMIN)
  @Delete("users/:id")
  async deleteUser(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    await this.authService.deleteUser(id, request.user);
    return { ok: true };
  }

  @Roles(UserRole.ADMIN)
  @Patch("users/:id/role")
  updateUserRole(
    @Param("id") id: string,
    @Body() body: UpdateUserRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.authService.updateUserRole(id, body.role, request.user);
  }

  @Roles(UserRole.ADMIN)
  @Patch("users/:id/active")
  updateUserActive(
    @Param("id") id: string,
    @Body() body: UpdateUserActiveDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.authService.updateUserActive(id, body.isActive, request.user);
  }

  @Roles(UserRole.ADMIN)
  @Patch("users/:id/password")
  setUserPassword(
    @Param("id") id: string,
    @Body() body: SetUserPasswordDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.authService.setUserPassword(
      id,
      body.newPassword,
      request.user,
    );
  }

  private sessionCookieOptions() {
    return {
      httpOnly: true,
      secure: this.configService.get<string>("NODE_ENV") === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 60 * 24 * 60 * 60 * 1000,
    };
  }
}
