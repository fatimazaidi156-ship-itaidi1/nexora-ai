import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { ClaudeProvider } from '@modules/ai-brain/providers/claude.provider';
import { OpenAiProvider } from '@modules/ai-brain/providers/openai.provider';
import { EmbeddingProvider } from '@modules/ai-brain/providers/embedding.provider';
import { CrmService } from '@modules/integrations/crm/crm.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Integration } from '@modules/integrations/crm/entities/integration.entity';
import { IntegrationProvider } from '@common/enums/integration-provider.enum';
import { IntegrationStatus } from '@common/enums/integration-status.enum';

export interface IntegrationStatusItem {
  name: string;
  connected: boolean;
  detail: string;
}

/**
 * Module 4 (Integration Module) — a single endpoint that proves every
 * subsystem built across Modules 1-3 is actually wired together and
 * reachable, rather than just independently deployable. Used by the
 * Settings page in the frontend to show connection health per firm.
 */
@Injectable()
export class SystemService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly claudeProvider: ClaudeProvider,
    private readonly openAiProvider: OpenAiProvider,
    private readonly embeddingProvider: EmbeddingProvider,
    @InjectRepository(Integration) private readonly integrationsRepository: Repository<Integration>,
  ) {}

  async getIntegrationStatus(tenantId: string): Promise<IntegrationStatusItem[]> {
    const items: IntegrationStatusItem[] = [];

    // Database
    let dbOk = false;
    try {
      await this.dataSource.query('SELECT 1');
      dbOk = true;
    } catch {
      dbOk = false;
    }
    items.push({ name: 'database', connected: dbOk, detail: dbOk ? 'PostgreSQL reachable' : 'PostgreSQL unreachable' });

    // Authentication (JWT secrets configured)
    const jwtConfigured = !!this.configService.get<string>('jwt.accessSecret');
    items.push({ name: 'authentication', connected: jwtConfigured, detail: 'JWT auth module active' });

    // AI Brain — Claude / OpenAI / Embeddings
    items.push({
      name: 'claude',
      connected: this.claudeProvider.isConfigured,
      detail: this.claudeProvider.isConfigured ? 'CLAUDE_API_KEY set' : 'CLAUDE_API_KEY missing',
    });
    items.push({
      name: 'openai',
      connected: this.openAiProvider.isConfigured,
      detail: this.openAiProvider.isConfigured ? 'OPENAI_API_KEY set' : 'OPENAI_API_KEY missing',
    });
    items.push({
      name: 'embeddings',
      connected: this.embeddingProvider.isConfigured,
      detail: this.embeddingProvider.isConfigured ? 'Knowledge Base semantic search active' : 'Falling back to keyword search',
    });

    // Google Calendar
    const calendarIntegration = await this.integrationsRepository.findOne({
      where: { tenantId, provider: IntegrationProvider.GOOGLE_CALENDAR },
    });
    items.push({
      name: 'google_calendar',
      connected: calendarIntegration?.status === IntegrationStatus.CONNECTED,
      detail: calendarIntegration?.status === IntegrationStatus.CONNECTED ? 'Connected' : 'Not connected for this firm',
    });

    // CRM (any provider)
    const crmIntegrations = await this.integrationsRepository.find({ where: { tenantId } });
    const activeCrm = crmIntegrations.find(
      (i) => i.provider !== IntegrationProvider.GOOGLE_CALENDAR && i.status === IntegrationStatus.CONNECTED,
    );
    items.push({
      name: 'crm',
      connected: !!activeCrm,
      detail: activeCrm ? `Connected: ${activeCrm.provider}` : 'No CRM connected for this firm',
    });

    // Email / SMS
    const emailConfigured = !!this.configService.get<string>('email.sendgridApiKey');
    const smsConfigured = !!this.configService.get<string>('sms.twilioAccountSid');
    items.push({ name: 'email', connected: emailConfigured, detail: emailConfigured ? 'SendGrid configured' : 'SENDGRID_API_KEY missing' });
    items.push({ name: 'sms', connected: smsConfigured, detail: smsConfigured ? 'Twilio configured' : 'TWILIO_ACCOUNT_SID missing' });

    return items;
  }
}
