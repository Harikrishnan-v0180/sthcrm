'use client';

import { cn } from '@/lib/utils';

/**
 * Animated beam that runs along the outer border of its parent. The parent
 * must be position-relative and rounded. Plays well as the rim-light on
 * CTAs and feature cards. Pure CSS, no JS.
 */
export function BorderBeam({
  className,
  size = 200,
  duration = 8,
  delay = 0,
  colorFrom = '#dc2626',
  colorTo = '#f59e0b',
}: {
  className?: string;
  size?: number;
  duration?: number;
  delay?: number;
  colorFrom?: string;
  colorTo?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 rounded-[inherit] [border:calc(var(--border-width)*1px)_solid_transparent]',
        '[mask-clip:padding-box,border-box] [mask-composite:intersect]',
        '[mask:linear-gradient(transparent,transparent),linear-gradient(white,white)]',
        'after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:animate-border-beam after:[animation-delay:var(--delay)] after:[background:linear-gradient(to_left,var(--color-from),var(--color-to),transparent)] after:[offset-anchor:90%_50%] after:[offset-path:rect(0_auto_auto_0_round_calc(var(--size)*1px))]',
        className,
      )}
      style={
        {
          '--size': size,
          '--duration': duration,
          '--border-width': 1.5,
          '--delay': `-${delay}s`,
          '--color-from': colorFrom,
          '--color-to': colorTo,
          animationDuration: `${duration}s`,
        } as React.CSSProperties
      }
    />
  );
}
