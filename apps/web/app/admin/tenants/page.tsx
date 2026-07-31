'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, Badge, ErrorBox, Button } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  planType: string;
  status: string;
  createdAt: string;
}

/**
 * Platform-level Admin Panel — Super Admin only. Distinct from the
 * per-firm Settings page: this is Nexora's own internal tool for managing
 * every law firm on the platform (suspend/reactivate accounts, see
 * platform-wide growth). A Firm Admin never sees this page or its data.
 */
export default function AdminTenantsPage() {
  const { ready, user } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const result = await apiFetch<Tenant[]>('/tenants');
      setTenants(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load tenants');
    }
  }

  useEffect(() => {
    if (ready) load();
  }, [ready]);

  async function toggleStatus(tenant: Tenant) {
    const action = tenant.status === 'suspended' ? 'activate' : 'suspend';
    await apiFetch(`/tenants/${tenant.id}/${action}`, { method: 'PATCH' });
    load();
  }

  if (ready && user?.role !== 'super_admin') {
    return (
      <DashboardShell title="Admin Panel">
        <ErrorBox message="This page is only available to Nexora Super Admins." />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Admin Panel — All Firms">
      {error && <ErrorBox message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <div className="text-2xl font-semibold">{tenants.length}</div>
          <div className="text-xs text-gray-500 mt-1">Total Firms</div>
        </Card>
        <Card>
          <div className="text-2xl font-semibold">{tenants.filter((t) => t.status === 'active').length}</div>
          <div className="text-xs text-gray-500 mt-1">Active</div>
        </Card>
        <Card>
          <div className="text-2xl font-semibold">{tenants.filter((t) => t.status === 'trial').length}</div>
          <div className="text-xs text-gray-500 mt-1">On Trial</div>
        </Card>
        <Card>
          <div className="text-2xl font-semibold">{tenants.filter((t) => t.status === 'suspended').length}</div>
          <div className="text-xs text-gray-500 mt-1">Suspended</div>
        </Card>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-2">Firm</th>
              <th>Subdomain</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id} className="border-b last:border-0">
                <td className="py-3 font-medium">{t.name}</td>
                <td className="text-gray-500">{t.subdomain}</td>
                <td className="text-gray-500">{t.planType}</td>
                <td><Badge value={t.status} /></td>
                <td className="text-gray-400 text-xs">{new Date(t.createdAt).toLocaleDateString()}</td>
                <td>
                  <Button variant={t.status === 'suspended' ? 'primary' : 'danger'} onClick={() => toggleStatus(t)}>
                    {t.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tenants.length === 0 && <div className="text-sm text-gray-400 text-center py-8">No firms yet.</div>}
      </Card>
    </DashboardShell>
  );
}
