import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import { CreateCaseTypeDto } from './dto/create-case-type.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Controller()
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post('leads')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('lead.create')
  async create(@Body() dto: CreateLeadDto, @CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.create(user.tenantId!, dto);
  }

  @Get('leads')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findAll(@Query() query: QueryLeadsDto, @CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.findAll(user.tenantId!, query);
  }

  @Get('leads/:id')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.findById(user.tenantId!, id);
  }

  @Patch('leads/:id')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('lead.update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.leadsService.update(user.tenantId!, id, dto);
  }

  @Patch('leads/:id/won')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @AuditLog('lead.mark_won')
  async markWon(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.markWon(user.tenantId!, id);
  }

  @Patch('leads/:id/lost')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @AuditLog('lead.mark_lost')
  async markLost(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.leadsService.markLost(user.tenantId!, id, reason);
  }

  // ---------- Case Types ----------

  @Post('case-types')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @AuditLog('case_type.create')
  async createCaseType(@Body() dto: CreateCaseTypeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.createCaseType(user.tenantId!, dto);
  }

  @Get('case-types')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  async findAllCaseTypes(@CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.findAllCaseTypes(user.tenantId!);
  }
}
