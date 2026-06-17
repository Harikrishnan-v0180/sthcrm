'use client';

import { useState, useCallback } from 'react';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { Toaster } from '@/components/ui/sonner';
import { MentorFloatingButton } from '@/components/mentor/mentor-floating-button';
import { SpeedCopilot } from '@/components/speed/speed-copilot';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMenu = useCallback(() => setMobileMenuOpen((v) => !v), []);
  const closeMenu = useCallback(() => setMobileMenuOpen(false), []);

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar — always visible via hidden lg:flex inside Sidebar */}
      <Sidebar />

      {/* Mobile sidebar overlay */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 lg:hidden"
            onClick={closeMenu}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">
            <Sidebar mobile onNavigate={closeMenu} />
          </aside>
        </>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar onMenuToggle={toggleMenu} />
        <main className="flex-1 overflow-y-auto bg-neutral-50 p-4 sm:p-6">{children}</main>
      </div>

      <MentorFloatingButton />
      <SpeedCopilot />
      <Toaster position="top-right" richColors />
    </div>
  );
}
