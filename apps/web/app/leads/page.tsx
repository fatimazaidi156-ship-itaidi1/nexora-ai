'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, Badge, ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface Lead {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: string;
  urgency: string;
  caseSummary: string | null;
  caseType?: { name: string } | null;
  createdAt: string;
}

const COLUMNS = ['new', 'qualifying', 'qualified', 'booked', 'won', 'lost'];

const URGENCY_DOT: Record<string, string> = {
  emergency: 'bg-red-500',
  high: 'bg-orange-500',
  standard: 'bg-gray-300',
  low: 'bg-gray-200',
};

export default function LeadsPage() {
  const { ready } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  async function loadLeads() {
    try {
      const result = await apiFetch<{ items: Lead[] }>('/leads?limit=100');
      setLeads(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load leads');
    }
  }

  useEffect(() => {
    if (ready) loadLeads();
  }, [ready]);

  async function updateStatus(leadId: string, status: string) {
    try {
      await apiFetch(`/leads/${leadId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      loadLeads();
    } catch {
      // no-op — a toast notification would go here in a fuller build
    }
  }

  const filtered = leads.filter((l) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return l.name?.toLowerCase().includes(q) || l.phone?.includes(q) || l.email?.toLowerCase().includes(q);
  });

  return (
    <DashboardShell title="Lead Pipeline">
      {error && <ErrorBox message={error} />}

      <input
        placeholder="Search by name, phone, or email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="border rounded-lg px-3 py-2 text-sm mb-6 w-full max-w-sm"
      />

      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNS.map((status) => {
          const columnLeads = filtered.filter((l) => l.status === status);
          return (
            <div key={status} className="w-72 shrink-0">
              <div className="flex items-center justify-between mb-3 px-1">
                <Badge value={status} />
                <span className="text-xs text-gray-400">{columnLeads.length}</span>
              </div>
              <div className="space-y-3">
                {columnLeads.map((lead) => (
                  <Card key={lead.id} className="!p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-sm">{lead.name || 'Unknown'}</div>
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${URGENCY_DOT[lead.urgency] || 'bg-gray-300'}`} title={lead.urgency} />
                    </div>
                    {lead.caseType && <div className="text-xs text-gray-500 mt-0.5">{lead.caseType.name}</div>}
                    {lead.caseSummary && <div className="text-xs text-gray-600 mt-2 line-clamp-2">{lead.caseSummary}</div>}
                    <div className="text-xs text-gray-400 mt-2">{lead.phone || lead.email || 'No contact info'}</div>
                    <select
                      value={lead.status}
                      onChange={(e) => updateStatus(lead.id, e.target.value)}
                      className="mt-3 w-full text-xs border rounded px-2 py-1"
                    >
                      {COLUMNS.map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </Card>
                ))}
                {columnLeads.length === 0 && (
                  <div className="text-xs text-gray-300 text-center py-6 border border-dashed rounded-lg">No leads</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </DashboardShell>
  );
}
