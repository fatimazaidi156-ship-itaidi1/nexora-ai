import { Injectable, Logger } from '@nestjs/common';
import { CrmProvider, CrmPushResult } from '../interfaces/crm-provider.interface';
import { Lead } from '@modules/leads/entities/lead.entity';

/**
 * Fallback provider for firms whose CRM isn't natively supported yet —
 * pushes the lead as a JSON POST to a firm-configured webhook URL
 * (e.g. a Zapier "Catch Hook" trigger), per SRS section 12.
 */
@Injectable()
export class GenericWebhookProvider implements CrmProvider {
  readonly name = 'generic_webhook';
  private readonly logger = new Logger(GenericWebhookProvider.name);

  async pushLead(credentials: Record<string, unknown>, lead: Lead): Promise<CrmPushResult> {
    const webhookUrl = credentials.webhookUrl as string | undefined;
    if (!webhookUrl) {
      return { success: false, error: 'No webhook URL configured for this integration' };
    }

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: lead.id,
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          caseSummary: lead.caseSummary,
          urgency: lead.urgency,
          source: lead.source,
          createdAt: lead.createdAt,
        }),
      });

      if (!response.ok) {
        return { success: false, error: `Webhook responded with status ${response.status}` };
      }

      return { success: true };
    } catch (err) {
      this.logger.error(`Generic webhook push failed: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
  }
}
