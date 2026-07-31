import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async dashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analyticsService.getDashboardSummary(user.tenantId!, from, to);
  }

  @Get('leads-by-status')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async leadsByStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getLeadsByStatus(user.tenantId!);
  }

  @Get('leads-by-source')
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  async leadsBySource(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getLeadsBySource(user.tenantId!);
  }
}
