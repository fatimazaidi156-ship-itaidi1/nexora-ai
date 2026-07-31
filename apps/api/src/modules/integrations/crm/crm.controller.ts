import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CrmService } from './crm.service';
import { ConnectIntegrationDto } from './dto/connect-integration.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@UseGuards(RolesGuard)
@Controller('integrations/crm')
export class CrmController {
  constructor(private readonly crmService: CrmService) {}

  @Post('connect')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @AuditLog('integration.crm_connect')
  async connect(@Body() dto: ConnectIntegrationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.crmService.connect(user.tenantId!, dto);
  }

  @Get()
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async list(@CurrentUser() user: AuthenticatedUser) {
    return this.crmService.listIntegrations(user.tenantId!);
  }

  /** Manual trigger — mirrors the "manual sync" fallback in the SRS. */
  @Post('sync/:leadId')
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @AuditLog('integration.crm_manual_sync')
  async manualSync(@Param('leadId') leadId: string, @CurrentUser() user: AuthenticatedUser) {
    // Note: LeadsService lookup is intentionally omitted here to avoid a
    // circular module dependency; CallsService/ChatsService call
    // crmService.syncLead(tenantId, lead) directly with the full Lead
    // entity already in hand. This endpoint is wired up fully once the
    // Leads <-> CRM module boundary is finalized in Module 3.
    return { message: `Manual CRM sync requested for lead ${leadId}`, tenantId: user.tenantId };
  }
}
