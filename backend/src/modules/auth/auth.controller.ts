import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Response } from "express";
import { AuthenticatedRequest } from "./auth.guard";
import { AuthService } from "./auth.service";
import { Public, Roles } from "./auth.decorators";
import { LoginDto, UpdateUserRoleDto } from "./dto/auth.dto";
import { UserRole } from "./models/user.schema";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post("login")
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { accessToken, user } = await this.authService.login(body);
    response.cookie("redrec_session", accessToken, this.sessionCookieOptions());
    return user;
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

  private sessionCookieOptions() {
    return {
      httpOnly: true,
      secure: this.configService.get<string>("NODE_ENV") === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 8 * 60 * 60 * 1000,
    };
  }
}
