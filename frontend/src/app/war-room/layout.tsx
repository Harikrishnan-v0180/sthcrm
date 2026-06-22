'use client';

import { useEffect } from 'react';

export default function WarRoomLayout({ children }: { children: React.ReactNode }) {
  // Auto-hide cursor after 5s of inactivity
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const body = document.body;

    function hideCursor() {
      body.style.cursor = 'none';
    }

    function showCursor() {
      body.style.cursor = '';
      clearTimeout(timer);
      timer = setTimeout(hideCursor, 5000);
    }

    showCursor();
    window.addEventListener('mousemove', showCursor);

    return () => {
      clearTimeout(timer);
      body.style.cursor = '';
      window.removeEventListener('mousemove', showCursor);
    };
  }, []);

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {children}
    </div>
  );
}
