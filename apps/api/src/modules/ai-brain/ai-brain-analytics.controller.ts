import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AiBrainAnalyticsService } from './ai-brain-analytics.service';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
@Controller('ai-brain-analytics')
export class AiBrainAnalyticsController {
  constructor(private readonly analyticsService: AiBrainAnalyticsService) {}

  @Get('summary')
  async summary(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analyticsService.getSummary(user.tenantId!, from, to);
  }
}
