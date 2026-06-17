'use client';

import { cn } from '@/lib/utils';

/**
 * Headline text with a metallic gradient sweep — the highlight band
 * traverses the text continuously. Pairs well with bold display text
 * on dark hero panels; on light panels, prefer the muted variant.
 */
export function ShinyText({
  children,
  className,
  variant = 'light',
}: {
  children: React.ReactNode;
  className?: string;
  variant?: 'light' | 'dark';
}) {
  const colors =
    variant === 'dark'
      ? {
          base: 'text-neutral-900',
          shine:
            'linear-gradient(110deg, transparent 40%, rgba(220, 38, 38, 0.55), transparent 60%)',
        }
      : {
          base: 'text-white',
          shine:
            'linear-gradient(110deg, transparent 40%, rgba(255, 255, 255, 0.85), transparent 60%)',
        };

  return (
    <span
      className={cn('shiny-text inline-block bg-clip-text', colors.base, className)}
      style={{
        backgroundImage: colors.shine,
        backgroundSize: '200% 100%',
        WebkitTextFillColor: 'transparent',
        WebkitBackgroundClip: 'text',
      }}
    >
      {children}
    </span>
  );
}
