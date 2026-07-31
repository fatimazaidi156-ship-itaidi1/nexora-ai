'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, ErrorBox, Button } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface Subscription {
  plan: string;
  status: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
}

function BillingSection() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    apiFetch<Subscription>('/billing/subscription').then(setSubscription).catch(() => {});
  }, []);

  async function upgrade(plan: 'starter' | 'growth' | 'scale') {
    setUpgrading(true);
    try {
      const result = await apiFetch<{ url: string }>('/billing/checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          plan,
          successUrl: `${window.location.origin}/settings?upgraded=true`,
          cancelUrl: `${window.location.origin}/settings`,
        }),
      });
      window.location.href = result.url;
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'Could not start checkout — Stripe may not be configured yet.');
    } finally {
      setUpgrading(false);
    }
  }

  if (!subscription) return <p className="text-sm text-gray-400">Loading…</p>;

  return (
    <div>
      <p className="text-sm text-gray-600 mb-1">
        Current plan: <span className="font-medium capitalize">{subscription.plan}</span> ·{' '}
        <span className="capitalize">{subscription.status.replace(/_/g, ' ')}</span>
      </p>
      {subscription.trialEndsAt && subscription.status === 'trialing' && (
        <p className="text-xs text-gray-400 mb-4">Trial ends {new Date(subscription.trialEndsAt).toLocaleDateString()}</p>
      )}
      <div className="flex gap-2 mt-3">
        {(['starter', 'growth', 'scale'] as const).map((plan) => (
          <Button key={plan} variant="secondary" onClick={() => upgrade(plan)} disabled={upgrading}>
            {plan === subscription.plan ? `Current: ${plan}` : `Switch to ${plan}`}
          </Button>
        ))}
      </div>
    </div>
  );
}

interface IntegrationStatusItem {
  name: string;
  connected: boolean;
  detail: string;
}

const INTEGRATION_LABELS: Record<string, string> = {
  database: '🗄️ Database',
  authentication: '🔐 Authentication',
  claude: '🧠 Claude (Anthropic)',
  openai: '🤖 OpenAI (GPT)',
  embeddings: '📚 Knowledge Base Embeddings',
  google_calendar: '📅 Google Calendar',
  crm: '🔗 CRM',
  email: '✉️ Email (SendGrid)',
  sms: '📱 SMS (Twilio)',
};

export default function SettingsPage() {
  const { ready, user } = useAuth();
  const [status, setStatus] = useState<IntegrationStatusItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectingCalendar, setConnectingCalendar] = useState(false);

  useEffect(() => {
    if (!ready) return;
    apiFetch<IntegrationStatusItem[]>('/system/integration-status')
      .then(setStatus)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load integration status'));
  }, [ready]);

  async function connectGoogleCalendar() {
    setConnectingCalendar(true);
    try {
      const result = await apiFetch<{ authUrl: string }>('/integrations/google-calendar/connect');
      window.open(result.authUrl, '_blank');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to start Google Calendar connection');
    } finally {
      setConnectingCalendar(false);
    }
  }

  return (
    <DashboardShell title="Settings">
      {error && <ErrorBox message={error} />}

      <Card className="mb-6">
        <h3 className="font-medium text-sm mb-1">Firm Account</h3>
        <p className="text-sm text-gray-600">
          {user?.name} · {user?.email} · Tenant ID: <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{user?.tenantId}</code>
        </p>
        <p className="text-xs text-gray-400 mt-1">
          Use this Tenant ID on the public <a href="/chat" className="underline">AI Chat demo page</a> to test your firm's chatbot.
        </p>
      </Card>

      <Card className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium text-sm">Integration Status</h3>
          <span className="text-xs text-gray-400">Live connectivity check across every connected subsystem</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(status || []).map((item) => (
            <div key={item.name} className="flex items-center justify-between border rounded-lg px-4 py-3">
              <div>
                <div className="text-sm font-medium">{INTEGRATION_LABELS[item.name] || item.name}</div>
                <div className="text-xs text-gray-500">{item.detail}</div>
              </div>
              <span className={`w-2.5 h-2.5 rounded-full ${item.connected ? 'bg-green-500' : 'bg-gray-300'}`} />
            </div>
          ))}
          {!status && <div className="text-sm text-gray-400 col-span-2">Loading…</div>}
        </div>
      </Card>

      <Card className="mb-6">
        <h3 className="font-medium text-sm mb-2">Billing &amp; Subscription</h3>
        <BillingSection />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <h3 className="font-medium text-sm mb-2">Google Calendar</h3>
          <p className="text-sm text-gray-600 mb-4">Connect a calendar to enable automatic consultation booking.</p>
          <Button onClick={connectGoogleCalendar} disabled={connectingCalendar}>
            {connectingCalendar ? 'Opening…' : 'Connect Google Calendar'}
          </Button>
        </Card>

        <Card>
          <h3 className="font-medium text-sm mb-2">AI Brain Configuration</h3>
          <p className="text-sm text-gray-600 mb-4">
            System prompts, the knowledge base, FAQ training, prompt templates, and the human
            handoff queue are managed in the dedicated AI Brain admin dashboard
            (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">apps/admin-ui/index.html</code>),
            served separately from this app.
          </p>
          <p className="text-xs text-gray-400">
            Run it locally with <code className="bg-gray-100 px-1 py-0.5 rounded">npx serve apps/admin-ui</code> and
            sign in with this same account.
          </p>
        </Card>
      </div>
    </DashboardShell>
  );
}
