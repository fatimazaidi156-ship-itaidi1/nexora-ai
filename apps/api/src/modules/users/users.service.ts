import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Role } from '@common/enums/role.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const existing = await this.usersRepository.findOne({
      where: { email: dto.email, tenantId: dto.tenantId ?? undefined },
    });

    if (existing) {
      throw new ConflictException('A user with this email already exists for this firm');
    }

    const saltRounds = this.configService.get<number>('jwt.saltRounds') ?? 12;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const user = this.usersRepository.create({
      tenantId: dto.tenantId ?? null,
      name: dto.name,
      email: dto.email,
      phone: dto.phone ?? null,
      passwordHash,
      role: dto.role,
    });

    return this.usersRepository.save(user);
  }

  async findAllByTenant(tenantId: string): Promise<User[]> {
    return this.usersRepository.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByEmail(email: string, tenantId?: string | null): Promise<User | null> {
    return this.usersRepository.findOne({
      where: (!tenantId) ? { email } : { email, tenantId: tenantId as string },
    });
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.getOrFail(id);
    Object.assign(user, dto);
    return this.usersRepository.save(user);
  }

  async setRefreshTokenHash(id: string, refreshTokenHash: string | null): Promise<void> {
    await this.usersRepository.update(id, { refreshTokenHash });
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.usersRepository.update(id, { lastLoginAt: new Date() });
  }

  async changePassword(id: string, newPasswordHash: string): Promise<void> {
    await this.usersRepository.update(id, { passwordHash: newPasswordHash });
  }

  async deactivate(id: string): Promise<User> {
    const user = await this.getOrFail(id);
    user.isActive = false;
    return this.usersRepository.save(user);
  }

  async createSuperAdminIfNotExists(email: string, plainPassword: string): Promise<User> {
    const existing = await this.findByEmail(email, null);
    if (existing) return existing;

    return this.create({
      name: 'Nexora Super Admin',
      email,
      password: plainPassword,
      role: Role.SUPER_ADMIN,
    });
  }

  private async getOrFail(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }
}
