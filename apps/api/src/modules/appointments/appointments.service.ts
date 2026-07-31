import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Appointment } from './entities/appointment.entity';
import { BookAppointmentDto } from './dto/book-appointment.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { AppointmentStatus } from '@common/enums/appointment-status.enum';
import { GoogleCalendarService } from '@modules/integrations/google-calendar/google-calendar.service';
import { LeadsService } from '@modules/leads/leads.service';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { LeadStatus } from '@common/enums/lead-status.enum';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentsRepository: Repository<Appointment>,
    private readonly googleCalendarService: GoogleCalendarService,
    private readonly leadsService: LeadsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getAvailability(tenantId: string, from: string, to: string, durationMinutes = 30) {
    return this.googleCalendarService.getAvailableSlots(
      tenantId,
      new Date(from),
      new Date(to),
      durationMinutes,
    );
  }

  /** Books a consultation: creates the Google Calendar event, then persists the appointment (FR-6, FR-8). */
  async book(tenantId: string, dto: BookAppointmentDto): Promise<Appointment> {
    const lead = await this.leadsService.findById(tenantId, dto.leadId);

    let calendarEventId: string | null = null;
    try {
      const event = await this.googleCalendarService.createEvent(tenantId, {
        title: `Consultation: ${lead.name ?? 'New Client'}`,
        description: lead.caseSummary ?? 'Consultation booked via Nexora AI',
        start: dto.startTime,
        end: dto.endTime,
        attendeeEmail: lead.email ?? undefined,
      });
      calendarEventId = event.externalEventId;
    } catch (err) {
      // Booking still proceeds even if Google Calendar isn't connected yet —
      // staff can manually add it. Failure is logged, not fatal.
      this.logger.warn(`Google Calendar event creation skipped/failed: ${(err as Error).message}`);
    }

    const appointment = this.appointmentsRepository.create({
      tenantId,
      leadId: dto.leadId,
      attorneyId: dto.attorneyId ?? null,
      calendarEventId,
      startTime: new Date(dto.startTime),
      endTime: new Date(dto.endTime),
      status: AppointmentStatus.SCHEDULED,
      notes: dto.notes ?? null,
    });
    const saved = await this.appointmentsRepository.save(appointment);

    await this.leadsService.update(tenantId, dto.leadId, { status: LeadStatus.BOOKED });

    if (lead.phone) {
      await this.notificationsService.notifyAppointmentBooked(
        tenantId,
        lead.phone,
        new Date(dto.startTime).toLocaleString(),
      );
    }
    if (lead.email) {
      await this.notificationsService.notifyLeadCaptured(tenantId, lead.email, 'your law firm');
    }

    return saved;
  }

  async findAll(tenantId: string): Promise<Appointment[]> {
    return this.appointmentsRepository.find({
      where: { tenantId },
      relations: ['lead', 'attorney'],
      order: { startTime: 'ASC' },
    });
  }

  async findById(tenantId: string, id: string): Promise<Appointment> {
    const appointment = await this.appointmentsRepository.findOne({
      where: { id, tenantId },
      relations: ['lead', 'attorney'],
    });
    if (!appointment) throw new NotFoundException(`Appointment ${id} not found`);
    return appointment;
  }

  async reschedule(tenantId: string, id: string, dto: RescheduleAppointmentDto): Promise<Appointment> {
    const appointment = await this.findById(tenantId, id);

    if (appointment.calendarEventId) {
      try {
        await this.googleCalendarService.cancelEvent(tenantId, appointment.calendarEventId);
      } catch (err) {
        this.logger.warn(`Failed to cancel old calendar event during reschedule: ${(err as Error).message}`);
      }
    }

    let calendarEventId: string | null = null;
    try {
      const event = await this.googleCalendarService.createEvent(tenantId, {
        title: `Consultation: ${appointment.lead?.name ?? 'Client'}`,
        description: appointment.notes ?? '',
        start: dto.startTime,
        end: dto.endTime,
        attendeeEmail: appointment.lead?.email ?? undefined,
      });
      calendarEventId = event.externalEventId;
    } catch (err) {
      this.logger.warn(`Calendar event creation on reschedule failed: ${(err as Error).message}`);
    }

    appointment.startTime = new Date(dto.startTime);
    appointment.endTime = new Date(dto.endTime);
    appointment.calendarEventId = calendarEventId;
    appointment.status = AppointmentStatus.RESCHEDULED;

    return this.appointmentsRepository.save(appointment);
  }

  async cancel(tenantId: string, id: string): Promise<Appointment> {
    const appointment = await this.findById(tenantId, id);

    if (appointment.calendarEventId) {
      try {
        await this.googleCalendarService.cancelEvent(tenantId, appointment.calendarEventId);
      } catch (err) {
        this.logger.warn(`Failed to cancel calendar event: ${(err as Error).message}`);
      }
    }

    appointment.status = AppointmentStatus.CANCELLED;
    return this.appointmentsRepository.save(appointment);
  }

  async markCompleted(tenantId: string, id: string): Promise<Appointment> {
    const appointment = await this.findById(tenantId, id);
    appointment.status = AppointmentStatus.COMPLETED;
    return this.appointmentsRepository.save(appointment);
  }
}
