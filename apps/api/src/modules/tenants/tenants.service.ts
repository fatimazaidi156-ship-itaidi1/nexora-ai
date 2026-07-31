import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from './entities/tenant.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { UsersService } from '@modules/users/users.service';
import { Role } from '@common/enums/role.enum';
import { TenantStatus } from '@common/enums/tenant-status.enum';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,
    private readonly usersService: UsersService,
  ) {}

  async create(dto: CreateTenantDto): Promise<Tenant> {
    const existingSubdomain = await this.tenantsRepository.findOne({
      where: { subdomain: dto.subdomain },
    });
    if (existingSubdomain) {
      throw new ConflictException('Subdomain is already taken');
    }

    const tenant = this.tenantsRepository.create({
      name: dto.name,
      subdomain: dto.subdomain,
      planType: dto.planType ?? 'starter',
      timezone: dto.timezone ?? 'UTC',
      contactEmail: dto.contactEmail ?? null,
      contactPhone: dto.contactPhone ?? null,
      status: TenantStatus.TRIAL,
    });
    const savedTenant = await this.tenantsRepository.save(tenant);

    // Automatically provision the firm's first admin account
    await this.usersService.create({
      tenantId: savedTenant.id,
      name: dto.adminName,
      email: dto.adminEmail,
      password: dto.adminPassword,
      role: Role.FIRM_ADMIN,
    });

    return savedTenant;
  }

  async findAll(): Promise<Tenant[]> {
    return this.tenantsRepository.find({ order: { createdAt: 'DESC' } });
  }

  async findById(id: string): Promise<Tenant> {
    const tenant = await this.tenantsRepository.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException(`Tenant with id ${id} not found`);
    }
    return tenant;
  }

  async findBySubdomain(subdomain: string): Promise<Tenant | null> {
    return this.tenantsRepository.findOne({ where: { subdomain } });
  }

  async update(id: string, dto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.findById(id);
    Object.assign(tenant, dto);
    return this.tenantsRepository.save(tenant);
  }

  async suspend(id: string): Promise<Tenant> {
    const tenant = await this.findById(id);
    tenant.status = TenantStatus.SUSPENDED;
    return this.tenantsRepository.save(tenant);
  }

  async activate(id: string): Promise<Tenant> {
    const tenant = await this.findById(id);
    tenant.status = TenantStatus.ACTIVE;
    return this.tenantsRepository.save(tenant);
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.findById(id);
    await this.tenantsRepository.softRemove(tenant);
  }
}
