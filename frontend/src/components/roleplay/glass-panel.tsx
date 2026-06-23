'use client';

import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'react';

interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  glow?: 'violet' | 'cyan' | 'none';
}

export function GlassPanel({ className, glow = 'none', children, ...props }: GlassPanelProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl',
        'border border-white/[0.08]',
        'bg-white/[0.03] backdrop-blur-xl',
        glow === 'none' &&
          'shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.05)]',
        glow === 'violet' &&
          'shadow-[0_0_40px_rgba(139,92,246,0.2),0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.07)]',
        glow === 'cyan' &&
          'shadow-[0_0_40px_rgba(34,211,238,0.15),0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.07)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
