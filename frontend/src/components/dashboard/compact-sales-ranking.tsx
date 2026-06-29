'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useTeamPerformance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';
import { ArrowUpRight, ArrowDownRight, Minus, Users } from 'lucide-react';
import Link from 'next/link';

type RankBy = 'Bookings' | 'Visits' | 'Conversion' | 'Collections';
const RANK_OPTIONS: RankBy[] = ['Bookings', 'Visits', 'Conversion', 'Collections'];

function TrendIcon({ dir }: { dir: string }) {
  if (dir === 'UP') return <ArrowUpRight className="size-3 text-emerald-500" />;
  if (dir === 'DOWN') return <ArrowDownRight className="size-3 text-red-400" />;
  return <Minus className="size-3 text-muted-foreground" />;
}

function RankBadge({ rank }: { rank: number }) {
  const cls =
    rank === 1 ? 'bg-amber-100 text-amber-700 border-amber-200' :
    rank === 2 ? 'bg-slate-100 text-slate-600 border-slate-200' :
    rank === 3 ? 'bg-orange-50 text-orange-600 border-orange-200' :
    'bg-muted text-muted-foreground border-border';
  return (
    <span className={cn('inline-flex size-6 items-center justify-center rounded-full border text-[11px] font-bold shrink-0', cls)}>
      {rank}
    </span>
  );
}

export function CompactSalesRanking() {
  const [rankBy, setRankBy] = useState<RankBy>('Bookings');
  const { data, isLoading } = useTeamPerformance(rankBy);

  // Filter out employees with zero activity
  const activeExecs = (data?.executives ?? []).filter((e) => {
    if (rankBy === 'Bookings') return e.bookings > 0;
    if (rankBy === 'Visits') return e.siteVisits > 0;
    if (rankBy === 'Conversion') return e.leadsAssigned > 0;
    if (rankBy === 'Collections') return Number(e.collectionsPaise) > 0;
    return true;
  }).slice(0, 5);

  function metricValue(e: (typeof activeExecs)[0]): string {
    if (rankBy === 'Bookings') return String(e.bookings);
    if (rankBy === 'Visits') return String(e.siteVisits);
    if (rankBy === 'Conversion') return Number(e.conversionRate).toFixed(1) + '%';
    if (rankBy === 'Collections') {
      const cr = Number(e.collectionsPaise) / 100 / 100_000;
      return cr >= 1 ? '₹' + cr.toFixed(0) + 'L' : '₹' + (Number(e.collectionsPaise) / 100).toFixed(0);
    }
    return '—';
  }

  return (
    <DashboardWidgetCard
      title="Sales Ranking"
      subtitle={data?.period}
      noPadding
      headerAction={
        <div className="flex gap-0.5">
          {RANK_OPTIONS.map((r) => (
            <button
              key={r}
              onClick={() => setRankBy(r)}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                rankBy === r ? 'bg-indigo-50 text-[#5b5ceb]' : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              {r}
            </button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-2 px-5 pb-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      ) : activeExecs.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center gap-2 px-5 pb-4 text-center">
          <Users className="size-6 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">No activity in this period</p>
        </div>
      ) : (
        <div className="divide-y divide-border/50">
          {activeExecs.map((e) => (
            <div key={e.userId} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary/40 transition-colors">
              <RankBadge rank={e.rank} />
              <div className="flex-1 min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{e.name}</p>
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <span>{e.leadsAssigned} leads</span>
                  <span>·</span>
                  <span>{e.siteVisits} visits</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-sm font-bold tabular-nums text-foreground">{metricValue(e)}</span>
                <TrendIcon dir={e.trendDirection} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View All footer */}
      <div className="border-t border-border/50 px-5 py-2.5">
        <Link
          href="/team"
          className="flex items-center justify-center gap-1 text-xs font-medium text-[#5b5ceb] hover:text-indigo-700 transition-colors"
        >
          View all team performance
          <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </DashboardWidgetCard>
  );
}
