'use client';

import { useState } from 'react';

import { cn } from '@/lib/utils';
import { useTeamPerformance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

type RankBy = 'Bookings' | 'Visits' | 'Conversion';

export function SalesExecutiveRanking() {
  const [rankBy, setRankBy] = useState<RankBy>('Bookings');
  const { data, isLoading } = useTeamPerformance(rankBy);

  return (
    <DashboardWidgetCard
      title="Sales Executive Ranking"
      subtitle={data?.period}
      noPadding
      headerAction={
        <div className="flex gap-1">
          {(['Bookings', 'Visits', 'Conversion'] as RankBy[]).map((r) => (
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
      {isLoading || !data ? (
        <div className="space-y-2 px-5 pb-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-5 py-2 text-left font-medium">#</th>
              <th className="px-2 py-2 text-left font-medium">Name</th>
              <th className="px-2 py-2 text-right font-medium">Leads</th>
              <th className="px-2 py-2 text-right font-medium">Visits</th>
              <th className="px-2 py-2 text-right font-medium">Bookings</th>
              <th className="px-5 py-2 text-right font-medium">Conv%</th>
            </tr>
          </thead>
          <tbody>
            {data.executives.map((e) => (
              <tr key={e.userId} className="border-b border-border/50 hover:bg-secondary/50 transition-colors">
                <td className="px-5 py-2.5">
                  <span className={cn(
                    'inline-flex size-5 items-center justify-center rounded-full text-[10px] font-bold',
                    e.rank === 1 ? 'bg-amber-100 text-amber-700' :
                    e.rank === 2 ? 'bg-slate-100 text-slate-600' :
                    e.rank === 3 ? 'bg-orange-50 text-orange-600' :
                    'bg-secondary text-muted-foreground',
                  )}>
                    {e.rank}
                  </span>
                </td>
                <td className="px-2 py-2.5 font-medium text-foreground truncate max-w-[100px]">{e.name}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{e.leadsAssigned}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{e.siteVisits}</td>
                <td className="px-2 py-2.5 text-right tabular-nums font-semibold">{e.bookings}</td>
                <td className="px-5 py-2.5 text-right tabular-nums">
                  {Number(e.conversionRate).toFixed(1)}%
                </td>
              </tr>
            ))}
            {data.executives.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-6 text-center text-muted-foreground">No data</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </DashboardWidgetCard>
  );
}
