'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: '📊' },
  { href: '/leads', label: 'Lead Pipeline', icon: '🧭' },
  { href: '/conversations', label: 'Conversations', icon: '💬' },
  { href: '/calendar', label: 'Calendar', icon: '📅' },
  { href: '/analytics', label: 'Analytics', icon: '📈' },
  { href: '/settings', label: 'Settings', icon: '⚙️' },
];

export default function DashboardShell({ title, children }: { title: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-60 bg-gray-900 text-gray-200 flex flex-col shrink-0">
        <div className="px-5 py-5 text-lg font-semibold text-white border-b border-gray-800">
          Nexora AI
        </div>
        <nav className="flex-1 py-3">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2 px-5 py-2.5 text-sm hover:bg-gray-800 transition ${
                pathname === item.href ? 'bg-gray-800 text-white' : ''
              }`}
            >
              <span>{item.icon}</span> {item.label}
            </Link>
          ))}
          {user?.role === 'super_admin' && (
            <Link
              href="/admin/tenants"
              className={`flex items-center gap-2 px-5 py-2.5 text-sm hover:bg-gray-800 transition border-t border-gray-800 mt-2 pt-4 ${
                pathname === '/admin/tenants' ? 'bg-gray-800 text-white' : ''
              }`}
            >
              <span>🛡️</span> Admin Panel
            </Link>
          )}
        </nav>
        <div className="px-5 py-4 border-t border-gray-800 text-xs text-gray-400">
          {user ? (
            <>
              <div className="text-gray-200">{user.name}</div>
              <div>{user.role}</div>
              <button onClick={logout} className="mt-2 text-gray-400 hover:text-white underline">
                Sign out
              </button>
            </>
          ) : (
            'Loading…'
          )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b px-6 py-4">
          <h1 className="text-xl font-semibold">{title}</h1>
        </header>
        <div className="flex-1 p-6 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
