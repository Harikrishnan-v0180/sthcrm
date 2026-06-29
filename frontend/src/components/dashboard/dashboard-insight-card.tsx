'use client';

import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TrendDirection } from '@/lib/api/types';

export interface DashboardInsightCardProps {
  title: string;
  value: string;
  delta: number;
  trendDirection: TrendDirection;
  subtitle: string;
  icon: LucideIcon;
  iconColorClass: string;
}

export function DashboardInsightCard({
  title,
  value,
  delta,
  trendDirection,
  subtitle,
  icon: Icon,
  iconColorClass,
}: DashboardInsightCardProps) {
  const up   = trendDirection === 'UP';
  const down = trendDirection === 'DOWN';

  return (
    <div
      className={cn(
        // Base surface
        'flex min-h-[155px] min-w-0 flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-5',
        // Shadow
        'shadow-[0_2px_12px_rgba(15,23,42,0.05)]',
        // Hover
        'transition-[transform,box-shadow,border-color] duration-200 ease-out',
        'hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_8px_28px_rgba(91,92,235,0.10)]',
        // Reduced motion
        'motion-reduce:translate-y-0 motion-reduce:transition-none',
      )}
    >
      {/* Top row: icon + delta badge */}
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-xl',
            iconColorClass,
          )}
        >
          <Icon className="size-4" />
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
            up
              ? 'bg-emerald-50 text-emerald-600'
              : down
                ? 'bg-red-50 text-red-600'
                : 'bg-secondary text-muted-foreground',
          )}
        >
          {up   && <ArrowUpRight   className="size-3" />}
          {down && <ArrowDownRight className="size-3" />}
          {!up && !down && <Minus className="size-3" />}
          {up ? '+' : ''}
          {Number(delta).toFixed(1)}%
        </span>
      </div>

      {/* Bottom: value + labels */}
      <div>
        <p className="font-display text-[1.875rem] font-bold leading-none tabular-nums text-foreground">
          {value}
        </p>
        <p className="mt-1.5 line-clamp-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground/70">{subtitle}</p>
      </div>
    </div>
  );
}
