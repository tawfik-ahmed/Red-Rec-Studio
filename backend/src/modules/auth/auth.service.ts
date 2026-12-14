import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'crypto';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Employee } from '../employees/schemas/employee.schema';
import { User, UserRole } from './schemas/user.schema';
import {
  ChangeOwnPasswordDto,
  CreateUserDto,
  LoginDto,
} from './dto/auth.dto';

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 60;
const PASSWORD_KEY_LENGTH = 64;

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  employee: { id: number; photo_url?: string } | null;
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

function parseUserId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Injectable()
export class AuthService {
  private readonly tokenSecret: string;

  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {
    this.tokenSecret = this.configService.get<string>('AUTH_TOKEN_SECRET') || '';
    if (this.tokenSecret.length < 32) {
      throw new Error('AUTH_TOKEN_SECRET must be set to at least 32 characters.');
    }
  }

  async login(
    credentials: LoginDto,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const username = credentials.username.trim().toLowerCase();
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.employee', 'employee')
      .addSelect(['user.passwordHash', 'user.passwordSalt'])
      .where('user.username = :username', { username })
      .getOne();
    if (!user) throw new UnauthorizedException('Invalid username or password.');

    const candidate = await derivePassword(
      credentials.password,
      user.passwordSalt,
    );
    const storedHash = Buffer.from(user.passwordHash, 'hex');
    if (
      candidate.length !== storedHash.length ||
      !timingSafeEqual(candidate, storedHash)
    ) {
      throw new UnauthorizedException('Invalid username or password.');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Invalid username or password.');
    }

    return {
      accessToken: this.createToken(String(user.id)),
      user: this.toPublicUser(user),
    };
  }

  async getUserFromToken(token: string): Promise<PublicUser | null> {
    const [encodedPayload, providedSignature, extra] = token.split('.');
    if (!encodedPayload || !providedSignature || extra !== undefined) {
      return null;
    }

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
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      );
    } catch {
      return null;
    }
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    const numericId = parseUserId(payload.sub);
    if (numericId === null) return null;
    const user = await this.userRepository.findOne({
      where: { id: numericId },
      relations: { employee: true },
    });
    return user?.isActive ? this.toPublicUser(user) : null;
  }

  async listUsers(): Promise<PublicUser[]> {
    const users = await this.userRepository.find({
      relations: { employee: true },
      order: { createdAt: 'ASC' },
    });
    return users.map((user) => this.toPublicUser(user));
  }

  async changeOwnPassword(
    currentUser: PublicUser,
    input: ChangeOwnPasswordDto,
  ): Promise<{ ok: true }> {
    const userId = parseUserId(currentUser.id);
    if (!userId) throw new UnauthorizedException('Authentication required.');
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect(['user.passwordHash', 'user.passwordSalt'])
      .where('user.id = :userId', { userId })
      .getOne();
    if (!user) throw new UnauthorizedException('Authentication required.');

    const currentHash = await derivePassword(
      input.currentPassword,
      user.passwordSalt,
    );
    const storedHash = Buffer.from(user.passwordHash, 'hex');
    if (
      currentHash.length !== storedHash.length ||
      !timingSafeEqual(currentHash, storedHash)
    ) {
      throw new BadRequestException('The current password is incorrect.');
    }

    await this.setPassword(user, input.newPassword);
    await this.userRepository.save(user);
    return { ok: true };
  }

  async setUserPassword(
    id: string,
    newPassword: string,
    currentUser: PublicUser,
  ): Promise<{ ok: true }> {
    const numericId = parseUserId(id);
    if (!numericId) throw new NotFoundException('User not found.');
    if (String(numericId) === currentUser.id) {
      throw new ForbiddenException(
        'Use the current-password form to change your own password.',
      );
    }

    const target = await this.userRepository.findOneBy({ id: numericId });
    if (!target) throw new NotFoundException('User not found.');
    if (target.role !== UserRole.MEMBER) {
      throw new ForbiddenException(
        'Admins and owners can only change member passwords.',
      );
    }

    await this.setPassword(target, newPassword);
    await this.userRepository.save(target);
    return { ok: true };
  }

  async createUser(input: CreateUserDto): Promise<PublicUser> {
    if (input.role === UserRole.OWNER) {
      throw new ForbiddenException(
        'Owner accounts must be provisioned directly in the database.',
      );
    }
    const username = input.username.trim().toLowerCase();
    if (await this.userRepository.existsBy({ username })) {
      throw new ConflictException('That username is already in use.');
    }
    if (!input.employee) {
      throw new BadRequestException('An account must be linked to an employee.');
    }
    const employee = await this.validateEmployeeAssignment(input.employee);

    const passwordSalt = randomBytes(16).toString('hex');
    const passwordHash = (
      await derivePassword(input.password, passwordSalt)
    ).toString('hex');
    const user = this.userRepository.create({
      username,
      displayName: input.displayName?.trim() || username,
      role: input.role,
      employee_id: employee.id,
      employee,
      passwordSalt,
      passwordHash,
    });
    try {
      await this.userRepository.save(user);
    } catch (error) {
      if (this.isDuplicateEntry(error)) {
        throw new ConflictException(
          'This username or employee account is already in use.',
        );
      }
      throw error;
    }
    return this.toPublicUser(user);
  }

  async deleteLinkedUserForEmployee(
    employeeId: number,
    currentUser: PublicUser,
    manager?: EntityManager,
  ): Promise<void> {
    if (!Number.isSafeInteger(employeeId) || employeeId <= 0) {
      throw new NotFoundException('Employee not found.');
    }
    const repository = manager?.getRepository(User) || this.userRepository;
    const linkedUser = await repository.findOneBy({
      employee_id: employeeId,
    });
    if (linkedUser) {
      await this.deleteUser(String(linkedUser.id), currentUser, manager);
    }
  }

  async deleteUser(
    id: string,
    currentUser: PublicUser,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager?.getRepository(User) || this.userRepository;
    const numericId = parseUserId(id);
    if (!numericId) throw new NotFoundException('User not found.');
    if (String(numericId) === currentUser.id) {
      throw new ForbiddenException('You cannot delete your own account.');
    }

    const target = await repository.findOneBy({ id: numericId });
    if (!target) throw new NotFoundException('User not found.');
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException('Owner accounts cannot be changed or deleted.');
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      target.role !== UserRole.MEMBER
    ) {
      throw new ForbiddenException('Admins can only delete member accounts.');
    }
    if (
      target.role === UserRole.ADMIN &&
      (await repository.countBy({
        role: In([UserRole.ADMIN, UserRole.OWNER]),
      })) <= 1
    ) {
      throw new ForbiddenException(
        'The last administrator account cannot be deleted.',
      );
    }
    await repository.remove(target);
  }

  async updateUserRole(
    id: string,
    role: UserRole.ADMIN | UserRole.MEMBER | UserRole.OWNER,
    currentUser: PublicUser,
  ): Promise<PublicUser> {
    const numericId = parseUserId(id);
    if (!numericId) throw new NotFoundException('User not found.');
    if (String(numericId) === currentUser.id) {
      throw new ForbiddenException('You cannot change your own account role.');
    }

    if (role === UserRole.OWNER) {
      if (currentUser.role !== UserRole.OWNER) {
        throw new ForbiddenException('Only the owner can transfer ownership.');
      }
      return this.transferOwnership(numericId);
    }

    const target = await this.userRepository.findOne({
      where: { id: numericId },
      relations: { employee: true },
    });
    if (!target) throw new NotFoundException('User not found.');
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException('Owner accounts cannot be changed or deleted.');
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      (target.role !== UserRole.MEMBER || role !== UserRole.ADMIN)
    ) {
      throw new ForbiddenException(
        'Admins may promote members to admin but cannot change or demote admin accounts.',
      );
    }

    target.role = role;
    await this.userRepository.save(target);
    return this.toPublicUser(target);
  }

  async updateUserActive(
    id: string,
    isActive: boolean,
    currentUser: PublicUser,
  ): Promise<PublicUser> {
    const numericId = parseUserId(id);
    if (!numericId) throw new NotFoundException('User not found.');
    if (String(numericId) === currentUser.id) {
      throw new ForbiddenException('You cannot deactivate your own account.');
    }

    const target = await this.userRepository.findOne({
      where: { id: numericId },
      relations: { employee: true },
    });
    if (!target) throw new NotFoundException('User not found.');
    if (target.role === UserRole.OWNER) {
      throw new ForbiddenException('Owner accounts cannot be deactivated.');
    }
    if (
      currentUser.role === UserRole.ADMIN &&
      target.role !== UserRole.MEMBER
    ) {
      throw new ForbiddenException('Admins can only manage member accounts.');
    }

    target.isActive = isActive;
    await this.userRepository.save(target);
    return this.toPublicUser(target);
  }

  private async transferOwnership(id: number): Promise<PublicUser> {
    await this.dataSource.transaction(async (manager) => {
      const target = await manager.findOneBy(User, { id });
      if (!target) throw new NotFoundException('User not found.');
      if (!target.isActive) {
        throw new ForbiddenException(
          'An inactive account cannot become the owner.',
        );
      }

      await manager.update(
        User,
        { role: UserRole.OWNER },
        { role: UserRole.ADMIN },
      );
      await manager.update(User, { id }, { role: UserRole.OWNER });
    });

    const target = await this.userRepository.findOne({
      where: { id },
      relations: { employee: true },
    });
    if (!target) throw new NotFoundException('User not found.');
    return this.toPublicUser(target);
  }

  private createToken(userId: string): string {
    const payload: TokenPayload = {
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    return `${encodedPayload}.${this.sign(encodedPayload)}`;
  }

  private sign(value: string): string {
    return createHmac('sha256', this.tokenSecret)
      .update(value)
      .digest('base64url');
  }

  private async validateEmployeeAssignment(
    employeeId: number,
  ): Promise<Employee> {
    if (!Number.isSafeInteger(employeeId) || employeeId <= 0) {
      throw new BadRequestException('Employee reference is invalid.');
    }
    const employee = await this.employeeRepository.findOneBy({ id: employeeId });
    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }
    if (await this.userRepository.existsBy({ employee_id: employee.id })) {
      throw new ConflictException(
        'This employee is already linked to an account.',
      );
    }
    return employee;
  }

  private toPublicUser(user: User): PublicUser {
    const employee = user.employee
      ? {
          id: user.employee.id,
          ...(user.employee.photo_url ? { photo_url: user.employee.photo_url } : {}),
        }
      : null;
    return {
      id: String(user.id),
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isActive: user.isActive,
      employee,
      createdAt: user.createdAt,
    };
  }

  private isDuplicateEntry(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ER_DUP_ENTRY'
    );
  }

  private async setPassword(user: User, password: string): Promise<void> {
    user.passwordSalt = randomBytes(16).toString('hex');
    user.passwordHash = (
      await derivePassword(password, user.passwordSalt)
    ).toString('hex');
  }
}
