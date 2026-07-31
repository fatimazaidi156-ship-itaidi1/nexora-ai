import { Controller, Get, UseGuards } from '@nestjs/common';
import { SystemService } from './system.service';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';

@UseGuards(RolesGuard)
@Roles(Role.FIRM_ADMIN, Role.SUPER_ADMIN)
@Controller('system')
export class SystemController {
  constructor(private readonly systemService: SystemService) {}

  @Get('integration-status')
  async integrationStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.systemService.getIntegrationStatus(user.tenantId!);
  }
}
