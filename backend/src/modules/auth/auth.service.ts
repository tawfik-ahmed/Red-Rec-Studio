import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectModel } from "@nestjs/mongoose";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { Model, Types } from "mongoose";
import { CreateUserDto, LoginDto } from "./dto/auth.dto";
import { User, UserDocument, UserRole } from "./models/user.schema";
import {
  Employee,
  EmployeeDocument,
} from "../employees/models/employee.schema";

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 8;
const PASSWORD_KEY_LENGTH = 64;

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  employee: { mongoId: string; id: number; photo_url?: string } | null;
  createdAt: Date;
}

interface TokenPayload {
  sub: string;
  exp: number;
}

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, PASSWORD_KEY_LENGTH, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });
}

@Injectable()
export class AuthService {
  private readonly tokenSecret: string;

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Employee.name)
    private readonly employeeModel: Model<EmployeeDocument>,
    private readonly configService: ConfigService,
  ) {
    this.tokenSecret =
      this.configService.get<string>("AUTH_TOKEN_SECRET") || "";
    if (this.tokenSecret.length < 32) {
      throw new Error(
        "AUTH_TOKEN_SECRET must be set to at least 32 characters.",
      );
    }
  }

  async login(
    credentials: LoginDto,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const username = credentials.username.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ username })
      .select("+passwordHash +passwordSalt")
      .populate("employee", "id photo_url")
      .exec();
    if (!user) throw new UnauthorizedException("Invalid username or password.");

    const candidate = await derivePassword(
      credentials.password,
      user.passwordSalt,
    );
    const storedHash = Buffer.from(user.passwordHash, "hex");
    if (
      candidate.length !== storedHash.length ||
      !timingSafeEqual(candidate, storedHash)
    ) {
      throw new UnauthorizedException("Invalid username or password.");
    }
    if (!user.isActive) {
      throw new UnauthorizedException("Invalid username or password.");
    }

    return {
      accessToken: this.createToken(String(user._id)),
      user: this.toPublicUser(user),
    };
  }

  async getUserFromToken(token: string): Promise<PublicUser | null> {
    const [encodedPayload, providedSignature, extra] = token.split(".");
    if (!encodedPayload || !providedSignature || extra !== undefined)
      return null;

    const expectedSignature = this.sign(encodedPayload);
    const expectedBuffer = Buffer.from(expectedSignature);
    const providedBuffer = Buffer.from(providedSignature);
    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      return null;
    }

    let payload: TokenPayload;
    try {
      payload = JSON.parse(
        Buffer.from(encodedPayload, "base64url").toString("utf8"),
      );
    } catch {
      return null;
    }
    if (
      typeof payload.sub !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000) ||
      !Types.ObjectId.isValid(payload.sub)
    ) {
      return null;
    }

    const user = await this.userModel
      .findById(payload.sub)
      .populate("employee", "id photo_url")
      .exec();
    return user?.isActive ? this.toPublicUser(user) : null;
  }

  async listUsers(): Promise<PublicUser[]> {
    const users = await this.userModel
      .find()
      .populate("employee", "id")
      .sort({ createdAt: 1 })
      .exec();
    return users.map((user) => this.toPublicUser(user));
  }

  async createUser(input: CreateUserDto): Promise<PublicUser> {
    if (input.role === UserRole.OWNER) {
      throw new ForbiddenException(
        "Owner accounts must be provisioned directly in the database.",
      );
    }
    const username = input.username.trim().toLowerCase();
    if (await this.userModel.exists({ username })) {
      throw new ConflictException("That username is already in use.");
    }
    if (!input.employee) {
      throw new BadRequestException("An account must be linked to an employee.");
    }
    const employee = await this.validateEmployeeAssignment(input.employee);

    const passwordSalt = randomBytes(16).toString("hex");
    const passwordHash = (
      await derivePassword(input.password, passwordSalt)
    ).toString("hex");
    try {
      const user = await this.userModel.create({
        username,
        displayName: input.displayName?.trim() || username,
        role: input.role,
        employee: employee._id,
        passwordSalt,
        passwordHash,
      });
      await user.populate("employee", "id");
      return this.toPublicUser(user);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw new ConflictException("That username is already in use.");
      }
      throw error;
    }
  }

  async deleteLinkedUserForEmployee(
    employeeId: string,
    currentUser: PublicUser,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(employeeId)) {
      throw new NotFoundException("Employee not found.");
    }
    const linkedUser = await this.userModel
      .findOne({ employee: new Types.ObjectId(employeeId) })
      .select("_id")
      .exec();
    if (linkedUser) {
      await this.deleteUser(String(linkedUser._id), currentUser);
    }
  }

  async deleteUser(id: string, currentUser: PublicUser): Promise<void> {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException("User not found.");
    if (id === currentUser.id) {
      throw new ForbiddenException("You cannot delete your own account.");
    }

    const target = await this.userModel.findById(id).exec();
    if (!target) throw new NotFoundException("User not found.");
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException("Owner accounts cannot be changed or deleted.");
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      target.role !== UserRole.MEMBER
    ) {
      throw new ForbiddenException(
        "Admins can only delete member accounts.",
      );
    }
    if (
      target.role === UserRole.ADMIN &&
      (await this.userModel.countDocuments({
        role: { $in: [UserRole.ADMIN, UserRole.OWNER] },
      })) <= 1
    ) {
      throw new ForbiddenException("The last administrator account cannot be deleted.");
    }
    await target.deleteOne();
  }

  async updateUserRole(
    id: string,
    role: UserRole.ADMIN | UserRole.MEMBER | UserRole.OWNER,
    currentUser: PublicUser,
  ): Promise<PublicUser> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException("User not found.");
    }
    if (id === currentUser.id) {
      throw new ForbiddenException("You cannot change your own account role.");
    }

    if (role === UserRole.OWNER) {
      if (currentUser.role !== UserRole.OWNER) {
        throw new ForbiddenException("Only the owner can transfer ownership.");
      }
      return this.transferOwnership(id);
    }

    const target = await this.userModel.findById(id).exec();
    if (!target) throw new NotFoundException("User not found.");
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException("Owner accounts cannot be changed or deleted.");
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      (target.role !== UserRole.MEMBER || role !== UserRole.ADMIN)
    ) {
      throw new ForbiddenException(
        "Admins may promote members to admin but cannot change or demote admin accounts.",
      );
    }
    if (target.role === role) {
      await target.populate("employee", "id");
      return this.toPublicUser(target);
    }

    target.role = role;
    await target.save();
    await target.populate("employee", "id");
    return this.toPublicUser(target);
  }

  async updateUserActive(
    id: string,
    isActive: boolean,
    currentUser: PublicUser,
  ): Promise<PublicUser> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException("User not found.");
    }
    if (id === currentUser.id) {
      throw new ForbiddenException("You cannot deactivate your own account.");
    }

    const target = await this.userModel.findById(id).exec();
    if (!target) throw new NotFoundException("User not found.");
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException("Owner accounts cannot be deactivated.");
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      target.role !== UserRole.MEMBER
    ) {
      throw new ForbiddenException("Admins can only manage member accounts.");
    }

    target.isActive = isActive;
    await target.save();
    await target.populate("employee", "id");
    return this.toPublicUser(target);
  }

  private async transferOwnership(id: string): Promise<PublicUser> {
    const session = await this.userModel.db.startSession();
    try {
      await session.withTransaction(async () => {
        const target = await this.userModel.findById(id).session(session).exec();
        if (!target) throw new NotFoundException("User not found.");
        if (!target.isActive) {
          throw new ForbiddenException(
            "An inactive account cannot become the owner.",
          );
        }

        await this.userModel.updateMany(
          { role: UserRole.OWNER },
          { $set: { role: UserRole.ADMIN } },
          { session },
        );
        target.role = UserRole.OWNER;
        await target.save({ session });
      });
    } finally {
      await session.endSession();
    }

    const target = await this.userModel
      .findById(id)
      .populate("employee", "id")
      .exec();
    if (!target) throw new NotFoundException("User not found.");
    return this.toPublicUser(target);
  }

  private createToken(userId: string): string {
    const payload: TokenPayload = {
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      "base64url",
    );
    return `${encodedPayload}.${this.sign(encodedPayload)}`;
  }

  private sign(value: string): string {
    return createHmac("sha256", this.tokenSecret)
      .update(value)
      .digest("base64url");
  }

  private async validateEmployeeAssignment(employeeRef: string): Promise<EmployeeDocument> {
    if (!Types.ObjectId.isValid(employeeRef)) {
      throw new BadRequestException("Employee reference is invalid.");
    }
    const employee = await this.employeeModel.findById(employeeRef).exec();
    if (!employee) {
      throw new NotFoundException("Employee not found.");
    }
    const query: Record<string, unknown> = {
      employee: employee._id,
    };
    if (await this.userModel.exists(query)) {
      throw new ConflictException(
        "This employee is already linked to an account.",
      );
    }
    return employee;
  }

  private toPublicUser(user: UserDocument): PublicUser {
    const employee =
      user.employee && !(user.employee instanceof Types.ObjectId)
        ? {
            mongoId: String(user.employee._id),
            id: user.employee.id,
            photo_url: user.employee.photo_url || '',
          }
        : null;
    return {
      id: String(user._id),
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isActive: user.isActive,
      employee,
      createdAt: user.createdAt,
    };
  }
}
