'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, StatCard, ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface DashboardSummary {
  newLeadsToday: number;
  totalLeads: number;
  wonLeads: number;
  conversionRatePercent: number;
  missedCallsRecovered: number;
  missedCallsTotal: number;
  consultationsBooked: number;
}

interface StatusBreakdown { status: string; count: number }
interface SourceBreakdown { source: string; count: number }

interface AiSummary {
  totalAiCalls: number;
  aiCallSuccessRatePercent: number | null;
  averageLatencyMs: number | null;
  callsByProvider: Record<string, number>;
  guardrailViolations: number;
  totalSessions: number;
  totalHandoffs: number;
  containmentRatePercent: number | null;
  avgHandoffResponseSeconds: number | null;
}

function BarRow({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max > 0 ? Math.max((count / max) * 100, 4) : 0;
  return (
    <div className="flex items-center gap-3 text-sm mb-2">
      <div className="w-32 shrink-0 text-gray-600 truncate">{label.replace(/_/g, ' ')}</div>
      <div className="flex-1 bg-gray-100 rounded-full h-3">
        <div className="bg-indigo-500 h-3 rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <div className="w-8 text-right text-gray-500">{count}</div>
    </div>
  );
}

export default function AnalyticsPage() {
  const { ready } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [byStatus, setByStatus] = useState<StatusBreakdown[]>([]);
  const [bySource, setBySource] = useState<SourceBreakdown[]>([]);
  const [aiSummary, setAiSummary] = useState<AiSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const [dash, status, source, ai] = await Promise.all([
          apiFetch<DashboardSummary>('/analytics/dashboard'),
          apiFetch<StatusBreakdown[]>('/analytics/leads-by-status'),
          apiFetch<SourceBreakdown[]>('/analytics/leads-by-source'),
          apiFetch<AiSummary>('/ai-brain-analytics/summary'),
        ]);
        setSummary(dash);
        setByStatus(status);
        setBySource(source);
        setAiSummary(ai);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load analytics');
      }
    })();
  }, [ready]);

  const maxStatus = Math.max(...byStatus.map((s) => s.count), 1);
  const maxSource = Math.max(...bySource.map((s) => s.count), 1);

  return (
    <DashboardShell title="Analytics">
      {error && <ErrorBox message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Leads" value={summary?.totalLeads} />
        <StatCard label="Won Leads" value={summary?.wonLeads} />
        <StatCard label="Conversion Rate" value={summary ? `${summary.conversionRatePercent}%` : undefined} />
        <StatCard label="Missed Calls Recovered" value={summary?.missedCallsRecovered} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <Card>
          <h3 className="font-medium text-sm mb-4">Leads by Status</h3>
          {byStatus.map((s) => (
            <BarRow key={s.status} label={s.status} count={s.count} max={maxStatus} />
          ))}
          {byStatus.length === 0 && <div className="text-sm text-gray-400">No data yet.</div>}
        </Card>
        <Card>
          <h3 className="font-medium text-sm mb-4">Leads by Source</h3>
          {bySource.map((s) => (
            <BarRow key={s.source} label={s.source} count={s.count} max={maxSource} />
          ))}
          {bySource.length === 0 && <div className="text-sm text-gray-400">No data yet.</div>}
        </Card>
      </div>

      <h2 className="text-sm font-medium text-gray-500 mb-3">AI Brain Performance</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total AI Calls" value={aiSummary?.totalAiCalls} />
        <StatCard label="Avg Latency" value={aiSummary?.averageLatencyMs != null ? `${aiSummary.averageLatencyMs} ms` : undefined} />
        <StatCard label="Containment Rate" value={aiSummary?.containmentRatePercent != null ? `${aiSummary.containmentRatePercent}%` : undefined} />
        <StatCard label="Avg Handoff Response" value={aiSummary?.avgHandoffResponseSeconds != null ? `${aiSummary.avgHandoffResponseSeconds}s` : undefined} />
      </div>

      <Card>
        <h3 className="font-medium text-sm mb-4">Calls by AI Provider</h3>
        <div className="flex gap-8">
          {Object.entries(aiSummary?.callsByProvider || {}).map(([provider, count]) => (
            <div key={provider} className="text-center">
              <div className="text-3xl font-semibold">{count}</div>
              <div className="text-xs text-gray-500 uppercase mt-1">{provider}</div>
            </div>
          ))}
          {(!aiSummary || Object.keys(aiSummary.callsByProvider).length === 0) && (
            <div className="text-sm text-gray-400">No AI calls recorded yet.</div>
          )}
        </div>
      </Card>
    </DashboardShell>
  );
}
