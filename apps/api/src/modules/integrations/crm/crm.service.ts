import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Integration } from './entities/integration.entity';
import { CrmSyncLog } from './entities/crm-sync-log.entity';
import { ClioProvider } from './providers/clio.provider';
import { HubspotProvider } from './providers/hubspot.provider';
import { GenericWebhookProvider } from './providers/generic-webhook.provider';
import { CrmProvider } from './interfaces/crm-provider.interface';
import { ConnectIntegrationDto } from './dto/connect-integration.dto';
import { Lead } from '@modules/leads/entities/lead.entity';
import { IntegrationProvider } from '@common/enums/integration-provider.enum';
import { IntegrationStatus } from '@common/enums/integration-status.enum';
import { SyncStatus } from '@common/enums/sync-status.enum';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { UsersService } from '@modules/users/users.service';
import { Role } from '@common/enums/role.enum';

const MAX_SYNC_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [1000, 3000, 9000]; // exponential backoff per SRS section 12

@Injectable()
export class CrmService {
  private readonly logger = new Logger(CrmService.name);
  private readonly providers: Record<string, CrmProvider>;

  constructor(
    @InjectRepository(Integration)
    private readonly integrationsRepository: Repository<Integration>,
    @InjectRepository(CrmSyncLog)
    private readonly syncLogsRepository: Repository<CrmSyncLog>,
    private readonly clioProvider: ClioProvider,
    private readonly hubspotProvider: HubspotProvider,
    private readonly genericWebhookProvider: GenericWebhookProvider,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
  ) {
    this.providers = {
      clio: clioProvider,
      hubspot: hubspotProvider,
      generic_webhook: genericWebhookProvider,
    };
  }

  async connect(tenantId: string, dto: ConnectIntegrationDto): Promise<Integration> {
    const providerEnum = dto.provider as IntegrationProvider;

    let integration = await this.integrationsRepository.findOne({
      where: { tenantId, provider: providerEnum },
    });

    if (!integration) {
      integration = this.integrationsRepository.create({ tenantId, provider: providerEnum });
    }

    integration.credentialsEncrypted = dto.credentials ?? null;
    integration.status = IntegrationStatus.CONNECTED;
    integration.lastError = null;

    return this.integrationsRepository.save(integration);
  }

  async getIntegration(tenantId: string, provider: string): Promise<Integration | null> {
    return this.integrationsRepository.findOne({
      where: { tenantId, provider: provider as IntegrationProvider },
    });
  }

  async listIntegrations(tenantId: string): Promise<Integration[]> {
    return this.integrationsRepository.find({ where: { tenantId } });
  }

  /**
   * Pushes a Lead to whichever CRM the firm has connected. Retries up to
   * MAX_SYNC_ATTEMPTS times with exponential backoff; on final failure,
   * alerts the Firm Admin so they can sync manually (SRS section 12).
   *
   * NOTE: retries here run in-process for simplicity. A high-volume
   * production deployment should move this onto a durable job queue
   * (BullMQ + Redis, already provisioned in docker-compose) so retries
   * survive a process restart.
   */
  async syncLead(tenantId: string, lead: Lead): Promise<CrmSyncLog> {
    const integrations = await this.listIntegrations(tenantId);
    const activeCrm = integrations.find(
      (i) => i.status === IntegrationStatus.CONNECTED && i.provider !== IntegrationProvider.GOOGLE_CALENDAR,
    );

    const syncLog = this.syncLogsRepository.create({
      tenantId,
      leadId: lead.id,
      crmProvider: activeCrm?.provider ?? IntegrationProvider.GENERIC_WEBHOOK,
      syncStatus: SyncStatus.PENDING,
      payload: { leadId: lead.id },
      attemptCount: 0,
    });
    await this.syncLogsRepository.save(syncLog);

    if (!activeCrm) {
      syncLog.syncStatus = SyncStatus.FAILED;
      syncLog.errorMessage = 'No CRM integration connected for this firm';
      return this.syncLogsRepository.save(syncLog);
    }

    const provider = this.providers[activeCrm.provider];
    if (!provider) {
      syncLog.syncStatus = SyncStatus.FAILED;
      syncLog.errorMessage = `No provider implementation registered for ${activeCrm.provider}`;
      return this.syncLogsRepository.save(syncLog);
    }

    for (let attempt = 1; attempt <= MAX_SYNC_ATTEMPTS; attempt++) {
      syncLog.attemptCount = attempt;
      syncLog.syncStatus = attempt > 1 ? SyncStatus.RETRYING : SyncStatus.PENDING;
      await this.syncLogsRepository.save(syncLog);

      const result = await provider.pushLead(activeCrm.credentialsEncrypted ?? {}, lead);

      if (result.success) {
        syncLog.syncStatus = SyncStatus.SUCCESS;
        syncLog.syncedAt = new Date();
        syncLog.errorMessage = null;
        await this.integrationsRepository.update(activeCrm.id, { lastSyncedAt: new Date(), lastError: null });
        return this.syncLogsRepository.save(syncLog);
      }

      syncLog.errorMessage = result.error ?? 'Unknown CRM sync error';
      this.logger.warn(`CRM sync attempt ${attempt} failed for lead ${lead.id}: ${syncLog.errorMessage}`);

      if (attempt < MAX_SYNC_ATTEMPTS) {
        await this.delay(RETRY_BACKOFF_MS[attempt - 1]);
      }
    }

    syncLog.syncStatus = SyncStatus.FAILED;
    await this.integrationsRepository.update(activeCrm.id, {
      status: IntegrationStatus.ERROR,
      lastError: syncLog.errorMessage,
    });
    await this.syncLogsRepository.save(syncLog);

    // Alert the Firm Admin per SRS section 14 (CRM sync failure email)
    const admins = (await this.usersService.findAllByTenant(tenantId)).filter((u) => u.role === Role.FIRM_ADMIN);
    for (const admin of admins) {
      await this.notificationsService.notifyCrmSyncFailure(
        tenantId,
        admin.email,
        lead.id,
        syncLog.errorMessage ?? 'Unknown error',
      );
    }

    return syncLog;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
