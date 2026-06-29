'use client';

import Link from 'next/link';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KpiCard } from '@/lib/api/types';

interface DashboardSummaryCardProps {
  card: KpiCard;
}

const inner = (card: KpiCard) => {
  const up   = card.trendDirection === 'UP';
  const down = card.trendDirection === 'DOWN';

  return (
    <div
      className={cn(
        // Base surface
        'group flex min-h-[140px] min-w-0 flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-5',
        // Shadow
        'shadow-[0_2px_12px_rgba(15,23,42,0.05)]',
        // Hover
        'transition-[transform,box-shadow,border-color] duration-200 ease-out',
        'hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_8px_28px_rgba(91,92,235,0.10)]',
        // Clickable indicator when wrapped in Link
        card.drillDownPath && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2',
        // Reduced motion
        'motion-reduce:translate-y-0 motion-reduce:transition-none',
      )}
    >
      {/* Top: label + trend badge */}
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p className="line-clamp-2 break-words text-xs font-semibold uppercase leading-tight tracking-wider text-muted-foreground">
          {card.label}
        </p>
        {card.trendPercent !== 0 && (
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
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
            {Number(card.trendPercent).toFixed(1)}%
          </span>
        )}
      </div>

      {/* Bottom: value + hint */}
      <div>
        <p className="text-2xl font-bold leading-none tabular-nums text-foreground xl:text-[26px]">
          {card.value}
        </p>
        {card.hint && (
          <p className="mt-1.5 truncate text-xs text-muted-foreground">{card.hint}</p>
        )}
      </div>
    </div>
  );
};

export function DashboardSummaryCard({ card }: DashboardSummaryCardProps) {
  if (card.drillDownPath) {
    return <Link href={card.drillDownPath}>{inner(card)}</Link>;
  }
  return inner(card);
}
