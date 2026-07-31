import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendSmsInput {
  to: string;
  body: string;
}

/**
 * Thin adapter over Twilio's REST API (default Phase-1 SMS provider).
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly fromNumber?: string;

  constructor(private readonly configService: ConfigService) {
    this.accountSid = this.configService.get<string>('sms.twilioAccountSid');
    this.authToken = this.configService.get<string>('sms.twilioAuthToken');
    this.fromNumber = this.configService.get<string>('sms.twilioFromNumber');
  }

  async send(input: SendSmsInput): Promise<void> {
    if (!this.accountSid || !this.authToken || !this.fromNumber) {
      this.logger.warn(`Twilio not configured — skipping SMS send to ${input.to} (dev no-op)`);
      return;
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`;
    const body = new URLSearchParams({
      To: input.to,
      From: this.fromNumber,
      Body: input.body,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`Twilio SMS send failed: ${response.status} ${errText}`);
      throw new Error(`SMS send failed with status ${response.status}`);
    }
  }
}
