import { Injectable, Logger } from '@nestjs/common';
import { CrmProvider, CrmPushResult } from '../interfaces/crm-provider.interface';
import { Lead } from '@modules/leads/entities/lead.entity';

@Injectable()
export class HubspotProvider implements CrmProvider {
  readonly name = 'hubspot';
  private readonly logger = new Logger(HubspotProvider.name);
  private readonly baseUrl = 'https://api.hubapi.com';

  async pushLead(credentials: Record<string, unknown>, lead: Lead): Promise<CrmPushResult> {
    const accessToken = credentials.accessToken as string | undefined;
    if (!accessToken) {
      return { success: false, error: 'HubSpot integration is not connected (missing access token)' };
    }

    try {
      const response = await fetch(`${this.baseUrl}/crm/v3/objects/contacts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          properties: {
            firstname: lead.name?.split(' ')[0] ?? 'Unknown',
            lastname: lead.name?.split(' ').slice(1).join(' ') || 'Lead',
            email: lead.email,
            phone: lead.phone,
            lead_source: lead.source,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return { success: false, error: `HubSpot API error ${response.status}: ${errText}` };
      }

      const data = await response.json();
      return { success: true, externalRecordId: String(data?.id ?? '') };
    } catch (err) {
      this.logger.error(`HubSpot push failed: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
  }
}
