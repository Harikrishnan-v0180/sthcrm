'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Mouse-tracking spotlight — a soft radial gradient that follows the cursor
 * over its parent. Plays well inside dark hero/login panels. Falls back to
 * a centred glow on touch devices.
 */
export function Spotlight({
  className,
  color = 'rgba(255, 255, 255, 0.10)',
}: {
  className?: string;
  color?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    function move(e: PointerEvent) {
      const rect = parent!.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      el!.style.setProperty('--x', `${x}%`);
      el!.style.setProperty('--y', `${y}%`);
    }
    parent.addEventListener('pointermove', move);
    return () => parent.removeEventListener('pointermove', move);
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 transition-[background] duration-200',
        className,
      )}
      style={{
        background: `radial-gradient(600px circle at var(--x, 50%) var(--y, 30%), ${color}, transparent 60%)`,
      }}
    />
  );
}
