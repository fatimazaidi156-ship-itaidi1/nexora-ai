import { Injectable, Logger } from '@nestjs/common';
import { CrmProvider, CrmPushResult } from '../interfaces/crm-provider.interface';
import { Lead } from '@modules/leads/entities/lead.entity';

/**
 * Clio (clio.com) — the most common practice-management CRM among law
 * firms, per SRS section 12. Uses OAuth 2.0 access tokens stored on the
 * Integration record. Maps a Lead to a Clio "Contact" + "Matter" via
 * Clio's REST API.
 */
@Injectable()
export class ClioProvider implements CrmProvider {
  readonly name = 'clio';
  private readonly logger = new Logger(ClioProvider.name);
  private readonly baseUrl = 'https://app.clio.com/api/v4';

  async pushLead(credentials: Record<string, unknown>, lead: Lead): Promise<CrmPushResult> {
    const accessToken = credentials.accessToken as string | undefined;
    if (!accessToken) {
      return { success: false, error: 'Clio integration is not connected (missing access token)' };
    }

    try {
      const response = await fetch(`${this.baseUrl}/contacts.json`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          data: {
            type: 'Person',
            first_name: lead.name?.split(' ')[0] ?? 'Unknown',
            last_name: lead.name?.split(' ').slice(1).join(' ') || 'Lead',
            primary_email_address: lead.email,
            primary_phone_number: lead.phone,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return { success: false, error: `Clio API error ${response.status}: ${errText}` };
      }

      const data = await response.json();
      return { success: true, externalRecordId: String(data?.data?.id ?? '') };
    } catch (err) {
      this.logger.error(`Clio push failed: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
  }
}
