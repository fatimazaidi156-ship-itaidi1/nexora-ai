import { Controller, Get, Param, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PortalService } from './portal.service';
import { Public } from '@common/decorators/public.decorator';

@Controller('portal')
export class PortalController {
  constructor(
    private readonly portalService: PortalService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Get(':leadId')
  async getPortal(@Param('leadId') leadId: string, @Query('token') token: string) {
    const secret = this.configService.get<string>('jwt.accessSecret') ?? 'dev_access_secret';
    return this.portalService.getPortalData(leadId, token, secret);
  }
}
