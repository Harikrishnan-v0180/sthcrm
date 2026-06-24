'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { MentorChat } from '@/components/mentor/mentor-chat';

export function MentorFloatingButton() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Hide on the dedicated /mentor page and immersive voice sessions.
  if (pathname?.startsWith('/mentor') || pathname?.startsWith('/roleplay/session') || pathname?.startsWith('/speed')) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AI mentor"
        className="bg-slate-900 text-white hover:bg-slate-800 fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ring-1 ring-black/10 transition-all hover:shadow-xl active:scale-95 sm:bottom-6 sm:right-6"
      >
        <Sparkles className="text-brand-yellow-400 size-4" />
        <span className="hidden sm:inline">Ask Mentor</span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col p-0 sm:max-w-xl"
        >
          <SheetHeader className="flex flex-row items-center justify-between border-b border-slate-200 px-4 py-3">
            <SheetTitle className="flex items-center gap-2 text-base">
              <Sparkles className="text-brand-yellow-500 size-4" />
              P2 Mentor
            </SheetTitle>
            <button
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </SheetHeader>
          <div className="flex-1 overflow-hidden">
            <MentorChat variant="panel" />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
