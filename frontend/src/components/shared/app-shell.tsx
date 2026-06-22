'use client';

import { useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { Toaster } from '@/components/ui/sonner';
import { MentorFloatingButton } from '@/components/mentor/mentor-floating-button';
import { SpeedCopilot } from '@/components/speed/speed-copilot';
import { cn } from '@/lib/utils';

// Routes that need a full-screen dark canvas (no padding, no bg-slate-50)
const IMMERSIVE_ROUTES = ['/speed'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = useCallback(() => setMobileMenuOpen((v) => !v), []);
  const closeMenu = useCallback(() => setMobileMenuOpen(false), []);

  const isImmersive = IMMERSIVE_ROUTES.some((r) => pathname.startsWith(r));

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />

      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={closeMenu} />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">
            <Sidebar mobile onNavigate={closeMenu} />
          </aside>
        </>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar onMenuToggle={toggleMenu} />
        <main
          className={cn(
            'flex-1 overflow-y-auto',
            isImmersive ? 'bg-background' : 'bg-background p-4 sm:p-6 lg:p-7',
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
