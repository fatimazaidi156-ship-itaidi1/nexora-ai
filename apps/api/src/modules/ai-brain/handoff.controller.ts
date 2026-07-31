import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { HandoffService } from './handoff.service';
import { CreateHandoffDto } from './dto/create-handoff.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@Controller('handoffs')
export class HandoffController {
  constructor(private readonly handoffService: HandoffService) {}

  /** Called by the AI engine itself (or the widget) when escalation is needed. */
  @Public()
  @Post(':tenantId')
  async create(@Param('tenantId') tenantId: string, @Body() dto: CreateHandoffDto) {
    return this.handoffService.create(tenantId, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Get('queue')
  async queue(@CurrentUser() user: AuthenticatedUser) {
    return this.handoffService.findQueue(user.tenantId!);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Patch(':id/acknowledge')
  @AuditLog('handoff.acknowledge')
  async acknowledge(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.handoffService.acknowledge(user.tenantId!, id, user.userId);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Patch(':id/resolve')
  @AuditLog('handoff.resolve')
  async resolve(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.handoffService.resolve(user.tenantId!, id);
  }
}
