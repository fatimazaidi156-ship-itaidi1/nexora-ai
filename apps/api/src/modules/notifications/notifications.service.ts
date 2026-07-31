import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { EmailProvider } from './providers/email.provider';
import { SmsProvider } from './providers/sms.provider';
import { NotificationType } from '@common/enums/notification-type.enum';
import { NotificationChannel } from '@common/enums/notification-channel.enum';
import { NotificationStatus } from '@common/enums/notification-status.enum';

export interface NotifyInput {
  tenantId: string;
  type: NotificationType;
  channel: NotificationChannel;
  userId?: string | null;
  recipientContact?: string | null; // required for EMAIL/SMS to an external client
  subject?: string;
  message: string;
}

/**
 * Central fan-out point for every outbound notification in the platform —
 * lead confirmations, appointment reminders, urgent-lead alerts to staff,
 * missed-call text-backs, and CRM sync failure alerts (see SRS section 14).
 * Every send is logged to `notifications` regardless of success/failure.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
    private readonly emailProvider: EmailProvider,
    private readonly smsProvider: SmsProvider,
  ) {}

  async notify(input: NotifyInput): Promise<Notification> {
    const record = this.notificationsRepository.create({
      tenantId: input.tenantId,
      userId: input.userId ?? null,
      recipientContact: input.recipientContact ?? null,
      type: input.type,
      channel: input.channel,
      subject: input.subject ?? null,
      message: input.message,
      status: NotificationStatus.PENDING,
    });
    await this.notificationsRepository.save(record);

    try {
      if (input.channel === NotificationChannel.EMAIL) {
        if (!input.recipientContact) throw new Error('recipientContact (email) is required');
        await this.emailProvider.send({
          to: input.recipientContact,
          subject: input.subject ?? 'Notification from your law firm',
          html: `<p>${input.message}</p>`,
        });
      } else if (input.channel === NotificationChannel.SMS) {
        if (!input.recipientContact) throw new Error('recipientContact (phone) is required');
        await this.smsProvider.send({ to: input.recipientContact, body: input.message });
      }
      // PUSH / IN_APP channels are stored for the dashboard bell icon only (Module 7)

      record.status = NotificationStatus.SENT;
      record.sentAt = new Date();
    } catch (err) {
      record.status = NotificationStatus.FAILED;
      record.errorMessage = (err as Error).message;
      this.logger.error(`Notification ${record.id} failed: ${record.errorMessage}`);
    }

    return this.notificationsRepository.save(record);
  }

  // ---------- Convenience helpers for common triggers (SRS section 14) ----------

  async notifyLeadCaptured(tenantId: string, clientEmail: string, firmName: string) {
    return this.notify({
      tenantId,
      type: NotificationType.LEAD_CAPTURED,
      channel: NotificationChannel.EMAIL,
      recipientContact: clientEmail,
      subject: `Thanks for contacting ${firmName}`,
      message: `Thanks for contacting ${firmName}, we'll follow up with you shortly.`,
    });
  }

  async notifyAppointmentBooked(tenantId: string, clientPhone: string, startTime: string) {
    return this.notify({
      tenantId,
      type: NotificationType.APPOINTMENT_BOOKED,
      channel: NotificationChannel.SMS,
      recipientContact: clientPhone,
      message: `Your consultation is confirmed for ${startTime}. Reply RESCHEDULE if you need to change it.`,
    });
  }

  async notifyUrgentLead(tenantId: string, staffUser: { id: string; email: string }, leadSummary: string) {
    return this.notify({
      tenantId,
      type: NotificationType.URGENT_LEAD,
      channel: NotificationChannel.EMAIL,
      userId: staffUser.id,
      recipientContact: staffUser.email,
      subject: 'Urgent lead — action needed',
      message: `New urgent lead: ${leadSummary}`,
    });
  }

  async notifyMissedCall(tenantId: string, clientPhone: string, bookingLink: string) {
    return this.notify({
      tenantId,
      type: NotificationType.MISSED_CALL,
      channel: NotificationChannel.SMS,
      recipientContact: clientPhone,
      message: `Sorry we missed you! Book a time that works for you here: ${bookingLink}`,
    });
  }

  async notifyCrmSyncFailure(tenantId: string, staffEmail: string, leadId: string, reason: string) {
    return this.notify({
      tenantId,
      type: NotificationType.CRM_SYNC_FAILURE,
      channel: NotificationChannel.EMAIL,
      recipientContact: staffEmail,
      subject: 'CRM sync failed',
      message: `Failed to sync lead ${leadId} to your CRM: ${reason}`,
    });
  }
}
