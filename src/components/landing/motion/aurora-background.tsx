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
      a: 'from-rose-300/60',
      b: 'from-brand-yellow-300/60',
      c: 'from-rose-200/50',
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
        'pointer-events-none absolute inset-0 overflow-hidden bg-white/50 backdrop-blur-[2px]',
        className,
      )}
      aria-hidden="true"
    >
      <svg className="pointer-events-none absolute hidden h-0 w-0">
        <filter id="liquid-distortion">
          <feTurbulence type="fractalNoise" baseFrequency="0.008" numOctaves="4" result="noise" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" in="noise" result="coloredNoise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="120" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="absolute inset-0 opacity-80" style={{ filter: 'url(#liquid-distortion)' }}>
        <div
          className={cn(
            'aurora-blob absolute -top-1/4 left-1/4 h-[60vh] w-[60vh] rounded-full bg-gradient-radial to-transparent blur-[80px]',
            palette.a,
          )}
          style={{ animationDelay: '0s' }}
        />
        <div
          className={cn(
            'aurora-blob absolute top-1/4 right-1/4 h-[55vh] w-[55vh] rounded-full bg-gradient-radial to-transparent blur-[80px]',
            palette.b,
          )}
          style={{ animationDelay: '-7s' }}
        />
        <div
          className={cn(
            'aurora-blob absolute bottom-0 left-1/3 h-[50vh] w-[50vh] rounded-full bg-gradient-radial to-transparent blur-[80px]',
            palette.c,
          )}
          style={{ animationDelay: '-14s' }}
        />
      </div>
      {/* Noise overlay for premium texture */}
      <div className="absolute inset-0 opacity-[0.03] mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }} />
    </div>
  );
}
