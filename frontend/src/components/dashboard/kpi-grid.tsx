'use client';

import Link from 'next/link';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KpiCard, KpisResponse } from '@/lib/api/types';

function KpiCardItem({ card }: { card: KpiCard }) {
  const up   = card.trendDirection === 'UP';
  const down = card.trendDirection === 'DOWN';

  const inner = (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm transition-all hover:shadow-md hover:border-[#5b5ceb]/20 group">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
        {card.label}
      </p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground leading-none">{card.value}</p>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        {card.trendPercent !== 0 && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold',
              up   ? 'bg-emerald-50 text-emerald-600' :
              down ? 'bg-red-50 text-red-600' :
                     'bg-secondary text-muted-foreground',
            )}
          >
            {up && <ArrowUpRight className="size-3" />}
            {down && <ArrowDownRight className="size-3" />}
            {!up && !down && <Minus className="size-3" />}
            {up ? '+' : ''}{Number(card.trendPercent).toFixed(1)}%
          </span>
        )}
        {card.hint && (
          <span className="text-muted-foreground truncate">{card.hint}</span>
        )}
      </div>
    </div>
  );

  return card.drillDownPath ? (
    <Link href={card.drillDownPath}>{inner}</Link>
  ) : inner;
}

interface KpiGridProps {
  data: KpisResponse;
}

export function KpiGrid({ data }: KpiGridProps) {
  const cards = [
    data.pipelineTotal,
    data.visitsToday,
    data.bookingsThisMonth,
    data.teamConversion,
    data.collectionsThisMonth,
    data.outstandingAmount,
    data.newLeads,
    data.activeProjects,
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => (
        <KpiCardItem key={card.id} card={card} />
      ))}
    </div>
  );
}

export function KpiGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-24 rounded-xl bg-secondary animate-pulse" />
      ))}
    </div>
  );
}
