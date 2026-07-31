'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { StatCard, Card, ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface DashboardSummary {
  newLeadsToday: number;
  totalLeads: number;
  conversionRatePercent: number;
  missedCallsRecovered: number;
  consultationsBooked: number;
}

interface AiSummary {
  totalAiCalls: number;
  aiCallSuccessRatePercent: number | null;
  containmentRatePercent: number | null;
  guardrailViolations: number;
  totalHandoffs: number;
}

export default function DashboardPage() {
  const { ready } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [aiSummary, setAiSummary] = useState<AiSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const [business, ai] = await Promise.all([
          apiFetch<DashboardSummary>('/analytics/dashboard'),
          apiFetch<AiSummary>('/ai-brain-analytics/summary'),
        ]);
        setSummary(business);
        setAiSummary(ai);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load dashboard');
      }
    })();
  }, [ready]);

  return (
    <DashboardShell title="Dashboard">
      {error && <ErrorBox message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="New Leads Today" value={summary?.newLeadsToday} />
        <StatCard label="Total Leads" value={summary?.totalLeads} />
        <StatCard label="Conversion Rate" value={summary ? `${summary.conversionRatePercent}%` : undefined} />
        <StatCard label="Consultations Booked" value={summary?.consultationsBooked} />
      </div>

      <h2 className="text-sm font-medium text-gray-500 mb-3 mt-8">AI Performance</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total AI Calls" value={aiSummary?.totalAiCalls} />
        <StatCard label="AI Success Rate" value={aiSummary?.aiCallSuccessRatePercent != null ? `${aiSummary.aiCallSuccessRatePercent}%` : undefined} />
        <StatCard label="Containment Rate" value={aiSummary?.containmentRatePercent != null ? `${aiSummary.containmentRatePercent}%` : undefined} />
        <StatCard label="Guardrail Triggers" value={aiSummary?.guardrailViolations} />
      </div>

      <div className="mt-8">
        <Card>
          <h3 className="font-medium text-sm mb-2">Quick Links</h3>
          <div className="flex flex-wrap gap-3 text-sm">
            <a href="/leads" className="text-indigo-600 hover:underline">View Lead Pipeline →</a>
            <a href="/conversations" className="text-indigo-600 hover:underline">View Conversations →</a>
            <a href="/calendar" className="text-indigo-600 hover:underline">View Calendar →</a>
            <a href="/settings" className="text-indigo-600 hover:underline">Configure Integrations →</a>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
