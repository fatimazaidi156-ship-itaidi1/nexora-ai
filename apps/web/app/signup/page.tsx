'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signup, login, ApiError } from '@/lib/api';
import { Button, Input, ErrorBox } from '@/components/ui';

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    subdomain: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signup(form);
      // Immediately sign the new Firm Admin in and drop them into the dashboard
      await login(form.adminEmail, form.adminPassword);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md bg-white border rounded-xl shadow-sm p-8">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Back to home</Link>
        <h1 className="text-xl font-semibold mt-4 mb-1">Start your free trial</h1>
        <p className="text-sm text-gray-500 mb-6">Set up your firm's AI receptionist in under a minute.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-gray-500">Firm name</label>
            <Input value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Smith & Associates Law" required />
          </div>
          <div>
            <label className="text-xs text-gray-500">Subdomain</label>
            <Input
              value={form.subdomain}
              onChange={(e) => update('subdomain', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              placeholder="smith-law"
              required
            />
          </div>
          <hr />
          <div>
            <label className="text-xs text-gray-500">Your name (Firm Admin)</label>
            <Input value={form.adminName} onChange={(e) => update('adminName', e.target.value)} placeholder="Jane Smith" required />
          </div>
          <div>
            <label className="text-xs text-gray-500">Your email</label>
            <Input type="email" value={form.adminEmail} onChange={(e) => update('adminEmail', e.target.value)} required />
          </div>
          <div>
            <label className="text-xs text-gray-500">Password</label>
            <Input type="password" value={form.adminPassword} onChange={(e) => update('adminPassword', e.target.value)} minLength={8} required />
          </div>
          {error && <ErrorBox message={error} />}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating your firm…' : 'Create account'}
          </Button>
        </form>

        <p className="text-sm text-gray-500 mt-6 text-center">
          Already have an account?{' '}
          <Link href="/login" className="text-gray-900 font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
