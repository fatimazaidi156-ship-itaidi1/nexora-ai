import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { Public } from '@common/decorators/public.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { RolesGuard } from '@common/guards/roles.guard';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  /**
   * Public self-signup endpoint: a new law firm registers itself and its
   * first Firm Admin account in one call. In production this may be gated
   * behind a sales/approval flow, but Phase 1 exposes it directly.
   */
  @Public()
  @Post('signup')
  async signup(@Body() dto: CreateTenantDto) {
    return this.tenantsService.create(dto);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  async create(@Body() dto: CreateTenantDto) {
    return this.tenantsService.create(dto);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  async findAll() {
    return this.tenantsService.findAll();
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN, Role.FIRM_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() currentUser: AuthenticatedUser) {
    if (currentUser.role === Role.FIRM_ADMIN && currentUser.tenantId !== id) {
      throw new ForbiddenException('Cannot access another firm’s data');
    }
    return this.tenantsService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.FIRM_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    if (currentUser.role === Role.FIRM_ADMIN && currentUser.tenantId !== id) {
      throw new ForbiddenException('Cannot modify another firm’s data');
    }
    // Firm Admins cannot change their own billing/lifecycle status
    if (currentUser.role === Role.FIRM_ADMIN) {
      delete dto.status;
    }
    return this.tenantsService.update(id, dto);
  }

  @Patch(':id/suspend')
  @Roles(Role.SUPER_ADMIN)
  async suspend(@Param('id') id: string) {
    return this.tenantsService.suspend(id);
  }

  @Patch(':id/activate')
  @Roles(Role.SUPER_ADMIN)
  async activate(@Param('id') id: string) {
    return this.tenantsService.activate(id);
  }
}
