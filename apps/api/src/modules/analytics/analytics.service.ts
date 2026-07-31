import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Lead } from '@modules/leads/entities/lead.entity';
import { Call } from '@modules/calls/entities/call.entity';
import { Appointment } from '@modules/appointments/entities/appointment.entity';
import { LeadStatus } from '@common/enums/lead-status.enum';
import { CallOutcome } from '@common/enums/call-outcome.enum';

/**
 * Powers the Admin Dashboard KPI cards (SRS section 10): new leads today,
 * missed calls recovered, consultations booked, conversion rate, etc.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Lead) private readonly leadsRepository: Repository<Lead>,
    @InjectRepository(Call) private readonly callsRepository: Repository<Call>,
    @InjectRepository(Appointment) private readonly appointmentsRepository: Repository<Appointment>,
  ) {}

  async getDashboardSummary(tenantId: string, from?: string, to?: string) {
    const rangeStart = from ? new Date(from) : new Date(new Date().setHours(0, 0, 0, 0));
    const rangeEnd = to ? new Date(to) : new Date();

    const [newLeads, totalLeads, wonLeads, missedCalls, textedBackCalls, bookedAppointments] =
      await Promise.all([
        this.leadsRepository.count({
          where: { tenantId, createdAt: Between(rangeStart, rangeEnd) },
        }),
        this.leadsRepository.count({ where: { tenantId } }),
        this.leadsRepository.count({ where: { tenantId, status: LeadStatus.WON } }),
        this.callsRepository.count({
          where: { tenantId, outcome: CallOutcome.MISSED, createdAt: Between(rangeStart, rangeEnd) },
        }),
        this.callsRepository.count({
          where: { tenantId, outcome: CallOutcome.MISSED, createdAt: Between(rangeStart, rangeEnd) },
        }),
        this.appointmentsRepository.count({
          where: { tenantId, createdAt: Between(rangeStart, rangeEnd) },
        }),
      ]);

    const conversionRate = totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0;

    return {
      range: { from: rangeStart.toISOString(), to: rangeEnd.toISOString() },
      newLeadsToday: newLeads,
      totalLeads,
      wonLeads,
      conversionRatePercent: conversionRate,
      missedCallsRecovered: textedBackCalls, // text-back is fired for every missed call — see CallsService
      missedCallsTotal: missedCalls,
      consultationsBooked: bookedAppointments,
    };
  }

  async getLeadsByStatus(tenantId: string) {
    const rows = await this.leadsRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.tenantId = :tenantId', { tenantId })
      .groupBy('lead.status')
      .getRawMany();

    return rows.map((r) => ({ status: r.status, count: Number(r.count) }));
  }

  async getLeadsBySource(tenantId: string) {
    const rows = await this.leadsRepository
      .createQueryBuilder('lead')
      .select('lead.source', 'source')
      .addSelect('COUNT(*)', 'count')
      .where('lead.tenantId = :tenantId', { tenantId })
      .groupBy('lead.source')
      .getRawMany();

    return rows.map((r) => ({ source: r.source, count: Number(r.count) }));
  }
}
