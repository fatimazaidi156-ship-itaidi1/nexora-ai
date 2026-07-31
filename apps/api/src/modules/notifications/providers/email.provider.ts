import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

/**
 * Thin adapter over SendGrid's HTTP API (default Phase-1 provider per the SRS
 * tech stack). Swap the implementation here to change providers without
 * touching NotificationsService.
 */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private readonly apiKey?: string;
  private readonly fromAddress: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('email.sendgridApiKey');
    this.fromAddress = this.configService.get<string>('email.fromAddress') ?? 'no-reply@nexora.ai';
  }

  async send(input: SendEmailInput): Promise<void> {
    if (!this.apiKey) {
      this.logger.warn(`SENDGRID_API_KEY not set — skipping email send to ${input.to} (dev no-op)`);
      return;
    }

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: input.to }] }],
        from: { email: this.fromAddress },
        subject: input.subject,
        content: [{ type: 'text/html', value: input.html }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`SendGrid send failed: ${response.status} ${errText}`);
      throw new Error(`Email send failed with status ${response.status}`);
    }
  }
}
