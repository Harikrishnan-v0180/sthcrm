'use client';

import { useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { Toaster } from '@/components/ui/sonner';
import { MentorFloatingButton } from '@/components/mentor/mentor-floating-button';
import { SpeedCopilot } from '@/components/speed/speed-copilot';
import { cn } from '@/lib/utils';

const IMMERSIVE_ROUTES = ['/speed', '/roleplay/session'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = useCallback(() => setMobileMenuOpen((v) => !v), []);
  const closeMenu = useCallback(() => setMobileMenuOpen(false), []);

  const isImmersive = IMMERSIVE_ROUTES.some((r) => pathname.startsWith(r));

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={closeMenu} />
          <aside className="fixed inset-y-0 left-0 z-50 lg:hidden">
            <Sidebar mobile onNavigate={closeMenu} />
          </aside>
        </>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        {!isImmersive && <TopBar onMenuToggle={toggleMenu} />}
        <main
          className={cn(
            'flex-1',
            isImmersive ? 'flex flex-col overflow-hidden' : 'overflow-y-auto p-5 sm:p-7 lg:p-8',
          )}
        >
          {children}
        </main>
      </div>

      <MentorFloatingButton />
      <SpeedCopilot />
      <Toaster position="top-right" richColors />
    </div>
  );
}
