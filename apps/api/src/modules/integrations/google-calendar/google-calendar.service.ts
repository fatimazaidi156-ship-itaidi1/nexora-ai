import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Integration } from '@modules/integrations/crm/entities/integration.entity';
import { IntegrationProvider } from '@common/enums/integration-provider.enum';
import { IntegrationStatus } from '@common/enums/integration-status.enum';

export interface TimeSlot {
  start: string; // ISO 8601
  end: string;
}

export interface BookedEvent {
  externalEventId: string;
  start: string;
  end: string;
  htmlLink?: string;
}

/**
 * Google Calendar integration (SRS section 13). Uses OAuth 2.0 (authorization
 * code flow) — the firm connects a calendar once via `getAuthUrl` /
 * `handleOAuthCallback`, after which we use the stored refresh token to:
 *   1. Query Free/Busy to compute open slots
 *   2. Create/update/cancel calendar events for booked consultations
 *
 * Uses the Google Calendar REST API directly via fetch to avoid adding the
 * full googleapis SDK as a hard dependency in Phase 2; swap for
 * `googleapis` client library if richer calendar features are needed later.
 */
@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly redirectUri?: string;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Integration)
    private readonly integrationsRepository: Repository<Integration>,
  ) {
    this.clientId = this.configService.get<string>('googleCalendar.clientId');
    this.clientSecret = this.configService.get<string>('googleCalendar.clientSecret');
    this.redirectUri = this.configService.get<string>('googleCalendar.redirectUri');
  }

  getAuthUrl(tenantId: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId ?? '',
      redirect_uri: this.redirectUri ?? '',
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: 'https://www.googleapis.com/auth/calendar',
      state: tenantId,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleOAuthCallback(tenantId: string, code: string): Promise<Integration> {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId ?? '',
        client_secret: this.clientSecret ?? '',
        redirect_uri: this.redirectUri ?? '',
        grant_type: 'authorization_code',
        code,
      }),
    });

    if (!tokenResponse.ok) {
      throw new Error(`Google OAuth token exchange failed: ${tokenResponse.status}`);
    }

    const tokens = await tokenResponse.json();

    let integration = await this.integrationsRepository.findOne({
      where: { tenantId, provider: IntegrationProvider.GOOGLE_CALENDAR },
    });
    if (!integration) {
      integration = this.integrationsRepository.create({
        tenantId,
        provider: IntegrationProvider.GOOGLE_CALENDAR,
      });
    }

    integration.credentialsEncrypted = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: Date.now() + tokens.expires_in * 1000,
    };
    integration.status = IntegrationStatus.CONNECTED;
    integration.lastError = null;

    return this.integrationsRepository.save(integration);
  }

  /**
   * Queries Free/Busy for the firm's calendar and returns up to `count`
   * open slots of `durationMinutes` within the given window, per FR-5/FR-6.
   */
  async getAvailableSlots(
    tenantId: string,
    windowStart: Date,
    windowEnd: Date,
    durationMinutes: number,
    count = 3,
  ): Promise<TimeSlot[]> {
    const integration = await this.getConnectedIntegration(tenantId);
    const accessToken = await this.ensureFreshAccessToken(integration);

    const response = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        timeMin: windowStart.toISOString(),
        timeMax: windowEnd.toISOString(),
        items: [{ id: 'primary' }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Google FreeBusy query failed: ${response.status}`);
    }

    const data = await response.json();
    const busy: Array<{ start: string; end: string }> = data.calendars?.primary?.busy ?? [];

    return this.computeOpenSlots(windowStart, windowEnd, busy, durationMinutes, count);
  }

  /** Creates a calendar event for a booked consultation (FR-6). */
  async createEvent(
    tenantId: string,
    input: { title: string; description: string; start: string; end: string; attendeeEmail?: string },
  ): Promise<BookedEvent> {
    const integration = await this.getConnectedIntegration(tenantId);
    const accessToken = await this.ensureFreshAccessToken(integration);

    const response = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          summary: input.title,
          description: input.description,
          start: { dateTime: input.start },
          end: { dateTime: input.end },
          attendees: input.attendeeEmail ? [{ email: input.attendeeEmail }] : [],
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Google Calendar event creation failed: ${response.status}`);
    }

    const event = await response.json();
    return { externalEventId: event.id, start: input.start, end: input.end, htmlLink: event.htmlLink };
  }

  async cancelEvent(tenantId: string, externalEventId: string): Promise<void> {
    const integration = await this.getConnectedIntegration(tenantId);
    const accessToken = await this.ensureFreshAccessToken(integration);

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${externalEventId}`,
      { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!response.ok && response.status !== 410) {
      throw new Error(`Google Calendar event cancellation failed: ${response.status}`);
    }
  }

  private async getConnectedIntegration(tenantId: string): Promise<Integration> {
    const integration = await this.integrationsRepository.findOne({
      where: { tenantId, provider: IntegrationProvider.GOOGLE_CALENDAR },
    });
    if (!integration || integration.status !== IntegrationStatus.CONNECTED) {
      throw new Error('Google Calendar is not connected for this firm');
    }
    return integration;
  }

  private async ensureFreshAccessToken(integration: Integration): Promise<string> {
    const creds = integration.credentialsEncrypted as {
      accessToken: string;
      refreshToken: string;
      expiresAt: number;
    };

    if (Date.now() < creds.expiresAt - 60_000) {
      return creds.accessToken;
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId ?? '',
        client_secret: this.clientSecret ?? '',
        refresh_token: creds.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      throw new Error(`Google token refresh failed: ${response.status}`);
    }

    const tokens = await response.json();
    integration.credentialsEncrypted = {
      ...creds,
      accessToken: tokens.access_token,
      expiresAt: Date.now() + tokens.expires_in * 1000,
    };
    await this.integrationsRepository.save(integration);

    return tokens.access_token;
  }

  private computeOpenSlots(
    windowStart: Date,
    windowEnd: Date,
    busy: Array<{ start: string; end: string }>,
    durationMinutes: number,
    count: number,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const busyRanges = busy
      .map((b) => ({ start: new Date(b.start).getTime(), end: new Date(b.end).getTime() }))
      .sort((a, b) => a.start - b.start);

    let cursor = windowStart.getTime();
    const durationMs = durationMinutes * 60 * 1000;
    const endMs = windowEnd.getTime();

    while (cursor + durationMs <= endMs && slots.length < count) {
      const slotEnd = cursor + durationMs;
      const overlaps = busyRanges.some((b) => cursor < b.end && slotEnd > b.start);

      if (!overlaps) {
        slots.push({ start: new Date(cursor).toISOString(), end: new Date(slotEnd).toISOString() });
        cursor = slotEnd;
      } else {
        const conflictingRange = busyRanges.find((b) => cursor < b.end && slotEnd > b.start)!;
        cursor = conflictingRange.end;
      }
    }

    return slots;
  }
}
