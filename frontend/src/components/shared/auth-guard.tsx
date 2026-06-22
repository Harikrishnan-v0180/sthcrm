'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/lib/store/auth-store';
import type { UserResponse } from '@/lib/api/types';

/**
 * Gate (app)/* routes behind a logged-in user.
 *
 * Why this isn't just `useEffect(hydrate, [])`:
 *
 *   On a hard refresh the JS bundle re-runs and the Zustand store resets to its
 *   defaults — `isAuthenticated: false`. The previous version watched both the
 *   Zustand-derived `isAuthenticated` AND a separate `hydrated` useState. Under
 *   concurrent rendering those two values can update in different commits, so
 *   the redirect effect occasionally saw `hydrated: true && isAuthenticated:
 *   false` for a single render and bounced the user to /login — i.e. "logged
 *   out on every refresh".
 *
 *   This rewrite drives the redirect decision off a SINGLE useState
 *   (`authStatus`) that we set ourselves after synchronously reading
 *   localStorage. We still push the user object into Zustand so the rest of the
 *   UI (sidebar, top-bar) can read it.
 */
type AuthStatus = 'checking' | 'in' | 'out';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const accessToken = localStorage.getItem('accessToken');
    const refreshToken = localStorage.getItem('refreshToken');
    const userStr = localStorage.getItem('user');

    if (!accessToken || !refreshToken || !userStr) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setAuthStatus('out');
      /* eslint-enable react-hooks/set-state-in-effect */
      return;
    }

    try {
      const parsedUser = JSON.parse(userStr) as UserResponse;
      // Mirror into the Zustand store so sidebar/top-bar etc. can read it.
      setUser(parsedUser);
      /* eslint-disable react-hooks/set-state-in-effect */
      setAuthStatus('in');
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Corrupt localStorage payload — wipe and force re-login.
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      /* eslint-disable react-hooks/set-state-in-effect */
      setAuthStatus('out');
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [setUser]);

  // Redirect after the decision is settled.
  useEffect(() => {
    if (authStatus === 'out') {
      router.replace('/login');
      return;
    }
    if (authStatus === 'in' && user?.mustChangePassword) {
      router.replace('/change-password');
    }
  }, [authStatus, user, router]);

  if (authStatus !== 'in' || user?.mustChangePassword) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="text-primary size-8 animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
