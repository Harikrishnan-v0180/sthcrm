'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * 21st.dev-style feature card with a cursor-tracking radial spotlight on
 * the surface. The spotlight uses the brand red→yellow gradient by default
 * and only shows while the pointer is over the card.
 *
 * Usage: wrap any card content. The wrapper provides the border, padding,
 * and rounded corners; pass `className` to add layout (col-span, height).
 */
export function MagicCard({
  children,
  className,
  gradientColor = 'rgba(220, 38, 38, 0.12)',
  gradientSize = 280,
}: {
  children: React.ReactNode;
  className?: string;
  gradientColor?: string;
  gradientSize?: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    el.style.setProperty('--opacity', '1');
  }

  function onLeave() {
    cardRef.current?.style.setProperty('--opacity', '0');
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-shadow duration-300 hover:shadow-xl hover:shadow-brand-red-600/10',
        className,
      )}
      style={
        {
          '--opacity': 0,
          '--mx': '50%',
          '--my': '50%',
          '--gradient-size': `${gradientSize}px`,
          '--gradient-color': gradientColor,
        } as React.CSSProperties
      }
    >
      {/* Spotlight layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[var(--opacity)] transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(var(--gradient-size) circle at var(--mx) var(--my), var(--gradient-color), transparent 70%)',
        }}
      />
      {/* Conic border sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'conic-gradient(from var(--angle, 0deg) at var(--mx) var(--my), rgba(220, 38, 38, 0.15), rgba(245, 158, 11, 0.15), rgba(220, 38, 38, 0.15))',
          maskImage:
            'radial-gradient(transparent 70%, black 71%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(transparent 70%, black 71%, transparent 100%)',
        }}
      />
      {children}
    </div>
  );
}
