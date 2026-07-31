'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getStoredUser, clearSession, AuthUser } from './api';

/**
 * Client-side auth guard hook used by every dashboard page. Redirects to
 * /login if there's no stored session. Kept intentionally simple (no
 * context provider) since each dashboard page is a small, independent
 * client component in this reference frontend.
 */
export function useAuth(redirectIfMissing = true) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored && redirectIfMissing) {
      router.replace('/login');
      return;
    }
    setUser(stored);
    setReady(true);
  }, []);

  function logout() {
    clearSession();
    router.replace('/login');
  }

  return { user, ready, logout };
}
