'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { API_BASE } from '@/lib/api';

interface PortalData {
  firmName: string;
  caseType: string | null;
  status: string;
  caseSummary: string | null;
  appointments: Array<{ id: string; startTime: string; endTime: string; status: string }>;
}

/**
 * Client Portal (Module 5 requirement) — a no-login-required page a lead
 * can bookmark or receive as a link (via the SMS/email confirmations
 * already sent by NotificationsService) to check on their case status and
 * upcoming consultation, without needing a staff account. Access is
 * controlled by a signed token in the URL, not a password.
 */
export default function ClientPortalPage() {
  const params = useParams<{ leadId: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/portal/${params.leadId}?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || 'Unable to load your case details');
        setData(json.data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [params.leadId, token]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading your case details…</div>;
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-sm text-center">
          <div className="text-3xl mb-3">🔒</div>
          <h1 className="font-semibold mb-2">Link not valid</h1>
          <p className="text-sm text-gray-500">{error || 'This portal link is invalid or has expired. Please contact the firm directly.'}</p>
        </div>
      </div>
    );
  }

  const upcoming = data.appointments.filter((a) => new Date(a.startTime) >= new Date() && a.status !== 'cancelled');

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="max-w-lg mx-auto">
        <h1 className="text-lg font-semibold mb-1">{data.firmName}</h1>
        <p className="text-sm text-gray-500 mb-8">Here's the latest on your case.</p>

        <div className="bg-white border rounded-xl p-6 mb-6">
          <div className="text-xs text-gray-400 uppercase mb-1">Status</div>
          <div className="text-lg font-medium mb-4 capitalize">{data.status.replace(/_/g, ' ')}</div>

          {data.caseType && (
            <>
              <div className="text-xs text-gray-400 uppercase mb-1">Matter Type</div>
              <div className="text-sm mb-4">{data.caseType}</div>
            </>
          )}

          {data.caseSummary && (
            <>
              <div className="text-xs text-gray-400 uppercase mb-1">Summary</div>
              <div className="text-sm text-gray-700">{data.caseSummary}</div>
            </>
          )}
        </div>

        <div className="bg-white border rounded-xl p-6">
          <div className="text-xs text-gray-400 uppercase mb-3">Upcoming Consultations</div>
          {upcoming.length > 0 ? (
            <div className="space-y-3">
              {upcoming.map((a) => (
                <div key={a.id} className="text-sm border rounded-lg p-3">
                  {new Date(a.startTime).toLocaleString()} – {new Date(a.endTime).toLocaleTimeString()}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No upcoming consultations scheduled yet.</p>
          )}
        </div>

        <p className="text-xs text-gray-400 mt-6 text-center">
          Questions? Reach out to {data.firmName} directly — this page is for reference only.
        </p>
      </div>
    </div>
  );
}
