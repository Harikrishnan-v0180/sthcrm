'use client';

import { ArrowUpRight, ArrowDownRight, Minus, Flame, TrendingUp, Landmark, BarChart3, MapPin, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TickerCard, TickersResponse } from '@/lib/api/types';

const TICKER_META: Record<string, { icon: React.ElementType; color: string }> = {
  hot_leads:       { icon: Flame,      color: 'text-orange-500 bg-orange-50' },
  booking_velocity:{ icon: TrendingUp, color: 'text-[#5b5ceb] bg-indigo-50' },
  collection_rate: { icon: Landmark,   color: 'text-emerald-600 bg-emerald-50' },
  conversion_trend:{ icon: BarChart3,  color: 'text-purple-600 bg-purple-50' },
  site_visit_rate: { icon: MapPin,     color: 'text-sky-600 bg-sky-50' },
  revenue_momentum:{ icon: Zap,        color: 'text-amber-600 bg-amber-50' },
};

interface TickerCardProps {
  card: TickerCard;
}

function TickerItem({ card }: TickerCardProps) {
  const meta = TICKER_META[card.id] ?? { icon: TrendingUp, color: 'text-muted-foreground bg-secondary' };
  const Icon = meta.icon;
  const up = card.changeDirection === 'UP';
  const down = card.changeDirection === 'DOWN';

  return (
    <div className="flex flex-1 min-w-[140px] flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className={cn('flex size-8 items-center justify-center rounded-lg text-xs', meta.color)}>
          <Icon className="size-4" />
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
            up ? 'bg-emerald-50 text-emerald-600' :
            down ? 'bg-red-50 text-red-600' :
            'bg-secondary text-muted-foreground',
          )}
        >
          {up && <ArrowUpRight className="size-3" />}
          {down && <ArrowDownRight className="size-3" />}
          {!up && !down && <Minus className="size-3" />}
          {up ? '+' : ''}{Number(card.changePercent).toFixed(1)}%
        </span>
      </div>
      <div>
        <p className="text-2xl font-bold tabular-nums text-foreground leading-none">{card.value}</p>
        <p className="mt-1 text-xs font-medium text-muted-foreground truncate">{card.label}</p>
        <p className="text-[10px] text-muted-foreground/70 truncate">{card.comparisonLabel}</p>
      </div>
    </div>
  );
}

interface IntelligenceTickerProps {
  data: TickersResponse;
}

export function IntelligenceTicker({ data }: IntelligenceTickerProps) {
  const cards = [
    data.hotLeads,
    data.bookingVelocity,
    data.collectionRate,
    data.conversionTrend,
    data.siteVisitRate,
    data.revenueMomentum,
  ];

  return (
    <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
      {cards.map((card) => (
        <TickerItem key={card.id} card={card} />
      ))}
    </div>
  );
}

export function IntelligenceTickerSkeleton() {
  return (
    <div className="flex gap-3 overflow-x-auto pb-1">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex-1 min-w-[140px] h-[108px] rounded-xl bg-secondary animate-pulse" />
      ))}
    </div>
  );
}
