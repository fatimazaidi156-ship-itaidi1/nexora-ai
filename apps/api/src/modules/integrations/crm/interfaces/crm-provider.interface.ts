import { Lead } from '@modules/leads/entities/lead.entity';

export interface CrmPushResult {
  success: boolean;
  externalRecordId?: string;
  error?: string;
}

/**
 * Adapter contract every CRM integration implements (Clio, HubSpot, generic
 * webhook, Salesforce, etc). CrmService depends only on this interface,
 * so adding a new CRM means adding one new class — no changes elsewhere.
 */
export interface CrmProvider {
  readonly name: string;
  pushLead(credentials: Record<string, unknown>, lead: Lead): Promise<CrmPushResult>;
}
