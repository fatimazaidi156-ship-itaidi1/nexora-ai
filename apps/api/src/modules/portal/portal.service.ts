import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Lead } from '@modules/leads/entities/lead.entity';
import { Appointment } from '@modules/appointments/entities/appointment.entity';

/**
 * Client Portal requirement: a lightweight, tokenized, no-login-required
 * portal a lead can use to check on their case status and upcoming
 * consultation — sent via the SMS/email confirmation links already fired
 * by NotificationsService in Module 2. Deliberately NOT a full authenticated
 * client account system (that's a larger Module 6+ deliverable); this is
 * the "check my appointment" MVP a real firm launch needs on day one.
 */
@Injectable()
export class PortalService {
  constructor(
    @InjectRepository(Lead) private readonly leadsRepository: Repository<Lead>,
    @InjectRepository(Appointment) private readonly appointmentsRepository: Repository<Appointment>,
  ) {}

  /** Deterministic, unguessable token derived from the lead id + a server secret. */
  generateToken(leadId: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(leadId).digest('hex').slice(0, 32);
  }

  async getPortalData(leadId: string, token: string, secret: string) {
    const expected = this.generateToken(leadId, secret);
    if (token !== expected) {
      throw new NotFoundException('Invalid or expired portal link');
    }

    const lead = await this.leadsRepository.findOne({ where: { id: leadId }, relations: ['caseType', 'tenant'] });
    if (!lead) throw new NotFoundException('Case not found');

    const appointments = await this.appointmentsRepository.find({
      where: { leadId },
      order: { startTime: 'ASC' },
    });

    return {
      firmName: lead.tenant?.name ?? 'Your Law Firm',
      caseType: lead.caseType?.name ?? null,
      status: lead.status,
      caseSummary: lead.caseSummary,
      appointments: appointments.map((a) => ({
        id: a.id,
        startTime: a.startTime,
        endTime: a.endTime,
        status: a.status,
      })),
    };
  }
}
