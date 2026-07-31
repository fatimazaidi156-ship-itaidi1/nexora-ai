'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, Badge, ErrorBox, Button, Input } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface Appointment {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  notes: string | null;
  lead?: { name: string | null; phone: string | null; email: string | null } | null;
}

interface Lead {
  id: string;
  name: string | null;
}

export default function CalendarPage() {
  const { ready } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showBookForm, setShowBookForm] = useState(false);
  const [form, setForm] = useState({ leadId: '', startTime: '', endTime: '', notes: '' });
  const [booking, setBooking] = useState(false);

  async function load() {
    try {
      const [appts, leadResult] = await Promise.all([
        apiFetch<Appointment[]>('/appointments'),
        apiFetch<{ items: Lead[] }>('/leads?limit=100'),
      ]);
      setAppointments(appts);
      setLeads(leadResult.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load calendar');
    }
  }

  useEffect(() => {
    if (ready) load();
  }, [ready]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setBooking(true);
    setError(null);
    try {
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          leadId: form.leadId,
          startTime: new Date(form.startTime).toISOString(),
          endTime: new Date(form.endTime).toISOString(),
          notes: form.notes || undefined,
        }),
      });
      setShowBookForm(false);
      setForm({ leadId: '', startTime: '', endTime: '', notes: '' });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to book appointment');
    } finally {
      setBooking(false);
    }
  }

  async function cancelAppointment(id: string) {
    if (!confirm('Cancel this appointment?')) return;
    await apiFetch(`/appointments/${id}/cancel`, { method: 'PATCH' });
    load();
  }

  const upcoming = appointments
    .filter((a) => new Date(a.startTime) >= new Date() && a.status !== 'cancelled')
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  const past = appointments
    .filter((a) => new Date(a.startTime) < new Date() || a.status === 'cancelled')
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  return (
    <DashboardShell title="Calendar">
      {error && <ErrorBox message={error} />}

      <div className="flex justify-between items-center mb-6">
        <p className="text-sm text-gray-500">
          Consultations booked here sync directly to your firm's connected Google Calendar.
        </p>
        <Button onClick={() => setShowBookForm((s) => !s)}>{showBookForm ? 'Cancel' : '+ Book Consultation'}</Button>
      </div>

      {showBookForm && (
        <Card className="mb-6">
          <form onSubmit={handleBook} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500">Lead</label>
              <select
                value={form.leadId}
                onChange={(e) => setForm({ ...form, leadId: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 text-sm"
                required
              >
                <option value="">Select a lead…</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>{l.name || l.id}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500">Notes (optional)</label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-gray-500">Start time</label>
              <Input type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
            </div>
            <div>
              <label className="text-xs text-gray-500">End time</label>
              <Input type="datetime-local" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={booking}>{booking ? 'Booking…' : 'Confirm Booking'}</Button>
            </div>
          </form>
        </Card>
      )}

      <h2 className="text-sm font-medium text-gray-500 mb-3">Upcoming</h2>
      <div className="space-y-3 mb-8">
        {upcoming.map((a) => (
          <Card key={a.id} className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">{a.lead?.name || 'Unknown client'}</div>
              <div className="text-xs text-gray-500 mt-0.5">
                {new Date(a.startTime).toLocaleString()} – {new Date(a.endTime).toLocaleTimeString()}
              </div>
              {a.notes && <div className="text-xs text-gray-400 mt-1">{a.notes}</div>}
            </div>
            <div className="flex items-center gap-3">
              <Badge value={a.status} />
              <button onClick={() => cancelAppointment(a.id)} className="text-xs text-red-600 hover:underline">Cancel</button>
            </div>
          </Card>
        ))}
        {upcoming.length === 0 && <div className="text-sm text-gray-400">No upcoming appointments.</div>}
      </div>

      <h2 className="text-sm font-medium text-gray-500 mb-3">Past</h2>
      <div className="space-y-3">
        {past.map((a) => (
          <Card key={a.id} className="flex items-center justify-between opacity-70">
            <div>
              <div className="text-sm font-medium">{a.lead?.name || 'Unknown client'}</div>
              <div className="text-xs text-gray-500 mt-0.5">{new Date(a.startTime).toLocaleString()}</div>
            </div>
            <Badge value={a.status} />
          </Card>
        ))}
        {past.length === 0 && <div className="text-sm text-gray-400">No past appointments.</div>}
      </div>
    </DashboardShell>
  );
}
