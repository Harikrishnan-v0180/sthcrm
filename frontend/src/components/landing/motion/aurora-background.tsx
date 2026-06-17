'use client';

import { cn } from '@/lib/utils';

/**
 * Aurora-style flowing color clouds for hero sections. Pure CSS animation
 * (no JS) — three large blurred radial gradients drift across each other
 * with a slow `aurora` keyframe defined in globals.css.
 *
 * Drop this as a position-relative parent's child; it fills 100% / 100%
 * and stays behind whatever content you layer over it.
 */
export function AuroraBackground({
  className,
  variant = 'warm',
}: {
  className?: string;
  /** 'warm' = brand red/yellow, 'cool' = navy/cyan, 'mono' = neutrals. */
  variant?: 'warm' | 'cool' | 'mono';
}) {
  const palette = {
    warm: {
      a: 'from-brand-red-300/60',
      b: 'from-brand-yellow-300/60',
      c: 'from-brand-red-200/50',
    },
    cool: {
      a: 'from-brand-navy-400/60',
      b: 'from-cyan-300/50',
      c: 'from-brand-navy-200/50',
    },
    mono: {
      a: 'from-neutral-300/50',
      b: 'from-neutral-200/40',
      c: 'from-neutral-400/30',
    },
  }[variant];

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        className,
      )}
      aria-hidden="true"
    >
      <div
        className={cn(
          'aurora-blob absolute -top-1/4 left-1/4 h-[60vh] w-[60vh] rounded-full bg-gradient-radial to-transparent blur-3xl',
          palette.a,
        )}
        style={{ animationDelay: '0s' }}
      />
      <div
        className={cn(
          'aurora-blob absolute top-1/4 right-1/4 h-[55vh] w-[55vh] rounded-full bg-gradient-radial to-transparent blur-3xl',
          palette.b,
        )}
        style={{ animationDelay: '-7s' }}
      />
      <div
        className={cn(
          'aurora-blob absolute bottom-0 left-1/3 h-[50vh] w-[50vh] rounded-full bg-gradient-radial to-transparent blur-3xl',
          palette.c,
        )}
        style={{ animationDelay: '-14s' }}
      />
    </div>
  );
}
