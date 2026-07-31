import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { AiUsageLog } from './entities/ai-usage-log.entity';
import { GuardrailViolation } from './entities/guardrail-violation.entity';
import { HandoffRequest } from './entities/handoff-request.entity';
import { ConversationTurn } from './entities/conversation-turn.entity';
import { HandoffStatus } from '@common/enums/handoff-status.enum';

/**
 * Conversation Analytics requirement — AI-specific metrics layered on top
 * of the business-level KPIs already in `modules/analytics` (Module 2):
 * provider/model usage split, latency, guardrail trigger rate, and the
 * single most important AI-receptionist metric, **containment rate**
 * (% of sessions the AI fully resolved without a human handoff).
 */
@Injectable()
export class AiBrainAnalyticsService {
  constructor(
    @InjectRepository(AiUsageLog) private readonly usageRepository: Repository<AiUsageLog>,
    @InjectRepository(GuardrailViolation) private readonly guardrailRepository: Repository<GuardrailViolation>,
    @InjectRepository(HandoffRequest) private readonly handoffRepository: Repository<HandoffRequest>,
    @InjectRepository(ConversationTurn) private readonly turnsRepository: Repository<ConversationTurn>,
  ) {}

  async getSummary(tenantId: string, from?: string, to?: string) {
    const rangeStart = from ? new Date(from) : new Date(new Date().setDate(new Date().getDate() - 30));
    const rangeEnd = to ? new Date(to) : new Date();
    const range = Between(rangeStart, rangeEnd);

    const [usageLogs, guardrailCount, handoffs, distinctSessions] = await Promise.all([
      this.usageRepository.find({ where: { tenantId, createdAt: range } }),
      this.guardrailRepository.count({ where: { tenantId, createdAt: range } }),
      this.handoffRepository.find({ where: { tenantId, createdAt: range } }),
      this.turnsRepository
        .createQueryBuilder('t')
        .select('DISTINCT t.session_id', 'sessionId')
        .where('t.tenant_id = :tenantId', { tenantId })
        .andWhere('t.created_at BETWEEN :start AND :end', { start: rangeStart, end: rangeEnd })
        .getRawMany(),
    ]);

    const totalSessions = distinctSessions.length;
    const escalatedSessionIds = new Set(handoffs.map((h) => h.sessionId).filter(Boolean));
    const containedSessions = totalSessions - escalatedSessionIds.size;
    const containmentRate = totalSessions > 0 ? Number(((containedSessions / totalSessions) * 100).toFixed(1)) : null;

    const byProvider: Record<string, number> = {};
    let totalLatency = 0;
    let successCount = 0;
    for (const log of usageLogs) {
      byProvider[log.provider] = (byProvider[log.provider] ?? 0) + 1;
      if (log.latencyMs) totalLatency += log.latencyMs;
      if (log.success) successCount++;
    }

    const resolvedHandoffs = handoffs.filter((h) => h.status === HandoffStatus.RESOLVED || h.acknowledgedAt);
    const avgHandoffResponseSeconds =
      resolvedHandoffs.length > 0
        ? Math.round(
            resolvedHandoffs.reduce(
              (sum, h) => sum + ((h.acknowledgedAt?.getTime() ?? h.createdAt.getTime()) - h.createdAt.getTime()) / 1000,
              0,
            ) / resolvedHandoffs.length,
          )
        : null;

    return {
      range: { from: rangeStart.toISOString(), to: rangeEnd.toISOString() },
      totalAiCalls: usageLogs.length,
      aiCallSuccessRatePercent: usageLogs.length > 0 ? Number(((successCount / usageLogs.length) * 100).toFixed(1)) : null,
      averageLatencyMs: usageLogs.length > 0 ? Math.round(totalLatency / usageLogs.length) : null,
      callsByProvider: byProvider,
      guardrailViolations: guardrailCount,
      totalSessions,
      totalHandoffs: handoffs.length,
      containmentRatePercent: containmentRate,
      avgHandoffResponseSeconds,
    };
  }
}
