import { IsNotEmpty, IsString } from 'class-validator';

/** Normalized inbound SMS webhook payload (e.g. adapted from Twilio's SMS webhook). */
export class ChatWebhookDto {
  @IsString()
  tenantId: string;

  @IsString()
  fromNumber: string;

  @IsString()
  @IsNotEmpty()
  body: string;
}
