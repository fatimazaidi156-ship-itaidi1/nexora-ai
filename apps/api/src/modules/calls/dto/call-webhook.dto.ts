import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';

/**
 * Normalized payload shape our webhook handler expects after adapting from
 * the raw voice-provider payload (e.g. Twilio's application/x-www-form-urlencoded
 * webhook body). See CallsController for the provider-specific adapter step.
 */
export class CallWebhookDto {
  @IsString()
  tenantId: string;

  @IsString()
  providerCallId: string;

  @IsIn(['ringing', 'in-progress', 'completed', 'no-answer', 'busy', 'failed', 'voicemail'])
  event: string;

  @IsString()
  @IsOptional()
  fromNumber?: string;

  @IsString()
  @IsOptional()
  toNumber?: string;

  @IsInt()
  @IsOptional()
  duration?: number;

  @IsString()
  @IsOptional()
  recordingUrl?: string;

  @IsString()
  @IsOptional()
  transcript?: string;
}
