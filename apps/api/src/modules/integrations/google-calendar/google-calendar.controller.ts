import { Controller, Get, Param, Query, Redirect, UseGuards } from '@nestjs/common';
import { GoogleCalendarService } from './google-calendar.service';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { AuditLog } from '@common/decorators/audit-log.decorator';

@Controller('integrations/google-calendar')
export class GoogleCalendarController {
  constructor(private readonly googleCalendarService: GoogleCalendarService) {}

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
  @Get('connect')
  @AuditLog('integration.google_calendar_connect_start')
  async connect(@CurrentUser() user: AuthenticatedUser) {
    return { authUrl: this.googleCalendarService.getAuthUrl(user.tenantId!) };
  }

  /** Google redirects here after the firm grants consent — `state` carries the tenantId. */
  @Public()
  @Get('callback')
  @Redirect()
  async callback(@Query('code') code: string, @Query('state') tenantId: string) {
    await this.googleCalendarService.handleOAuthCallback(tenantId, code);
    return { url: '/dashboard/settings/integrations?google_calendar=connected' };
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.SUPER_ADMIN)
  @Get('availability')
  async availability(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('durationMinutes') durationMinutes = '30',
  ) {
    const slots = await this.googleCalendarService.getAvailableSlots(
      user.tenantId!,
      new Date(from),
      new Date(to),
      parseInt(durationMinutes, 10),
    );
    return { slots };
  }
}
