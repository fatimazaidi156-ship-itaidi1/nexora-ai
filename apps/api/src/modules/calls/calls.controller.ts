import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { CallsService } from './calls.service';
import { CallWebhookDto } from './dto/call-webhook.dto';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/enums/role.enum';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser, AuthenticatedUser } from '@common/decorators/current-user.decorator';
import { verifyWebhookSignature } from '@common/utils/webhook-signature.util';

@Controller('calls')
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  /**
   * Voice provider webhook receiver (FR-1, FR-2, FR-11). Expects the
   * request to already be normalized to CallWebhookDto shape — in
   * production, an upstream Twilio-specific adapter (or API Gateway
   * transform) converts the provider's native payload (e.g.
   * application/x-www-form-urlencoded with CallSid/CallStatus/RecordingUrl)
   * into this normalized shape before it reaches here.
   */
  @Public()
  @Post('webhook')
  async handleWebhook(
    @Body() dto: CallWebhookDto,
    @Headers('x-webhook-signature') signature: string,
  ) {
    verifyWebhookSignature(JSON.stringify(dto), signature);
    return this.callsService.handleWebhookEvent(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @Get()
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.callsService.findAll(user.tenantId!);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.callsService.findById(user.tenantId!, id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.FIRM_ADMIN, Role.INTAKE_STAFF, Role.ATTORNEY, Role.SUPER_ADMIN)
  @Get(':id/transcript')
  async transcript(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.callsService.getTranscript(user.tenantId!, id);
  }
}
