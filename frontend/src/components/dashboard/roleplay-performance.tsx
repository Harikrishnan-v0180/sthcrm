'use client';

import { cn } from '@/lib/utils';
import { useRoleplayPerformance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

const BAND_STYLES: Record<string, string> = {
  EXCELLENT:        'bg-emerald-50 text-emerald-700',
  VERY_GOOD:        'bg-sky-50 text-sky-700',
  GOOD:             'bg-indigo-50 text-indigo-700',
  DEVELOPING:       'bg-amber-50 text-amber-700',
  NEEDS_IMPROVEMENT:'bg-red-50 text-red-700',
};

const BAND_LABELS: Record<string, string> = {
  EXCELLENT:        'Excellent',
  VERY_GOOD:        'Very Good',
  GOOD:             'Good',
  DEVELOPING:       'Developing',
  NEEDS_IMPROVEMENT:'Needs Work',
};

export function RoleplayPerformance() {
  const { data, isLoading } = useRoleplayPerformance();

  if (isLoading || !data) {
    return (
      <DashboardWidgetCard title="Roleplay Training">
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      </DashboardWidgetCard>
    );
  }

  return (
    <DashboardWidgetCard
      title="Roleplay Training"
      subtitle={`${data.totalSessionsCompleted} sessions · avg ${Number(data.avgScore).toFixed(0)}/100`}
    >
      <div className="flex gap-4 mb-4">
        <div className="flex-1 rounded-xl bg-secondary/60 p-3 text-center">
          <p className="text-2xl font-bold tabular-nums">{data.totalSessionsCompleted}</p>
          <p className="text-[10px] text-muted-foreground">Sessions</p>
        </div>
        <div className="flex-1 rounded-xl bg-secondary/60 p-3 text-center">
          <p className="text-2xl font-bold tabular-nums">{Number(data.avgScore).toFixed(0)}</p>
          <p className="text-[10px] text-muted-foreground">Avg Score</p>
        </div>
        <div className="flex-1 rounded-xl bg-red-50 p-3 text-center">
          <p className="text-2xl font-bold tabular-nums text-red-600">{data.employeesNeedingCoaching}</p>
          <p className="text-[10px] text-red-500">Need Coaching</p>
        </div>
      </div>

      {data.topPerformers.length > 0 && (
        <>
          <p className="text-xs font-semibold text-muted-foreground mb-2">Top Performers</p>
          <div className="space-y-1.5">
            {data.topPerformers.map((e) => (
              <div key={e.userId} className="flex items-center justify-between gap-2">
                <span className="text-xs truncate text-foreground">{e.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold tabular-nums">{Number(e.avgScore).toFixed(0)}</span>
                  <span className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                    BAND_STYLES[e.band] ?? 'bg-secondary text-muted-foreground',
                  )}>
                    {BAND_LABELS[e.band] ?? e.band}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </DashboardWidgetCard>
  );
}
