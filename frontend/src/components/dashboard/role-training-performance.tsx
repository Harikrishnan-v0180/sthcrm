'use client';

import { cn } from '@/lib/utils';
import { useRoleplayPerformance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';
import { Brain, TrendingUp, TrendingDown, Minus, Clock, Target } from 'lucide-react';
import Link from 'next/link';

const BAND_STYLES: Record<string, string> = {
  EXCELLENT:         'bg-emerald-50 text-emerald-700 border-emerald-200',
  VERY_GOOD:         'bg-sky-50 text-sky-700 border-sky-200',
  GOOD:              'bg-indigo-50 text-indigo-700 border-indigo-200',
  DEVELOPING:        'bg-amber-50 text-amber-700 border-amber-200',
  NEEDS_IMPROVEMENT: 'bg-red-50 text-red-600 border-red-200',
};

const BAND_SHORT: Record<string, string> = {
  EXCELLENT: 'Excellent', VERY_GOOD: 'Very Good', GOOD: 'Good',
  DEVELOPING: 'Developing', NEEDS_IMPROVEMENT: 'Needs Work',
};

function Stat({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl bg-secondary/50 p-3 text-center">
      <p className={cn('text-xl font-bold tabular-nums', color ?? 'text-foreground')}>{value}</p>
      <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">{label}</p>
      {sub && <p className="text-[10px] text-muted-foreground/70">{sub}</p>}
    </div>
  );
}

export function RoleTrainingPerformance() {
  const { data, isLoading, error } = useRoleplayPerformance();

  const isEmpty = !isLoading && !error && (!data || data.totalSessionsCompleted === 0);

  const avgScoreNum = data?.avgScore != null ? Number(data.avgScore) : null;
  const scoreChangeNum = data?.scoreChange != null ? Number(data.scoreChange) : null;
  const completionRateNum = data?.completionRate != null ? Number(data.completionRate) : null;
  const avgDurMin = data?.avgDurationSeconds != null ? Math.round(Number(data.avgDurationSeconds) / 60) : null;

  if (isLoading) {
    return (
      <DashboardWidgetCard title="Role Training">
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      </DashboardWidgetCard>
    );
  }

  if (error) {
    return (
      <DashboardWidgetCard title="Role Training">
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <Brain className="size-6 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">Unable to load training data</p>
        </div>
      </DashboardWidgetCard>
    );
  }

  if (isEmpty) {
    return (
      <DashboardWidgetCard title="Role Training">
        <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
          <div className="rounded-full bg-indigo-50 p-3">
            <Brain className="size-6 text-[#5b5ceb]" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">No training sessions yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Assign practice sessions to generate performance insights
            </p>
          </div>
          <Link
            href="/roleplay"
            className="flex items-center gap-1 rounded-lg bg-[#5b5ceb] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
          >
            <Brain className="size-3" />
            Open AI Mentor
          </Link>
        </div>
      </DashboardWidgetCard>
    );
  }

  return (
    <DashboardWidgetCard
      title="Role Training"
      subtitle={data ? `${data.totalSessionsCompleted} sessions · avg ${avgScoreNum?.toFixed(0) ?? '—'}/100` : undefined}
    >
      {/* Stat row */}
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="Sessions" value={data?.totalSessionsCompleted ?? 0} />
        <Stat
          label="Avg Score"
          value={avgScoreNum != null ? avgScoreNum.toFixed(0) : '—'}
          color={avgScoreNum != null ? (avgScoreNum >= 80 ? 'text-emerald-600' : avgScoreNum >= 60 ? 'text-amber-600' : 'text-red-500') : undefined}
        />
        <Stat
          label="Need Coaching"
          value={data?.employeesNeedingCoaching ?? 0}
          color={data?.employeesNeedingCoaching ? 'text-red-600' : 'text-emerald-600'}
        />
      </div>

      {/* Secondary stats */}
      <div className="mb-3 flex gap-4 text-xs text-muted-foreground">
        {completionRateNum != null && (
          <span className="flex items-center gap-1">
            <Target className="size-3 text-[#5b5ceb]" />
            Completion: <b className="text-foreground">{completionRateNum.toFixed(0)}%</b>
          </span>
        )}
        {avgDurMin != null && (
          <span className="flex items-center gap-1">
            <Clock className="size-3 text-muted-foreground" />
            Avg: <b className="text-foreground">{avgDurMin}m</b>
          </span>
        )}
        {scoreChangeNum != null && (
          <span className="flex items-center gap-1">
            {scoreChangeNum > 0 ? <TrendingUp className="size-3 text-emerald-500" /> : scoreChangeNum < 0 ? <TrendingDown className="size-3 text-red-500" /> : <Minus className="size-3" />}
            <span className={scoreChangeNum > 0 ? 'text-emerald-600' : scoreChangeNum < 0 ? 'text-red-500' : 'text-muted-foreground'}>
              {scoreChangeNum > 0 ? '+' : ''}{scoreChangeNum.toFixed(1)} pts
            </span>
          </span>
        )}
      </div>

      {/* Top performers */}
      {data?.topPerformers && data.topPerformers.length > 0 && (
        <>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Top Performers</p>
          <div className="space-y-1.5">
            {data.topPerformers.slice(0, 3).map((e) => (
              <div key={e.userId} className="flex items-center gap-2">
                <span className="flex-1 truncate text-xs text-foreground">{e.name}</span>
                <span className="text-xs font-bold tabular-nums">{Number(e.avgScore).toFixed(0)}</span>
                <span className={cn('rounded-full border px-1.5 py-0.5 text-[10px] font-medium', BAND_STYLES[e.band] ?? 'bg-secondary text-muted-foreground border-border')}>
                  {BAND_SHORT[e.band] ?? e.band}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Language breakdown */}
      {data?.languagePerformance && data.languagePerformance.length > 0 && (
        <div className="mt-3 flex gap-2 flex-wrap">
          {data.languagePerformance.slice(0, 3).map((l) => (
            <span key={l.language} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {l.language === 'en-IN' ? 'English' : l.language === 'hi-IN' ? 'Hindi' : l.language === 'te-IN' ? 'Telugu' : l.language} · {l.sessions}
            </span>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex gap-2 border-t border-border/50 pt-3">
        <Link
          href="/roleplay/analytics"
          className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
        >
          <Target className="size-3" />
          Training Report
        </Link>
        <Link
          href="/roleplay"
          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#5b5ceb] px-2 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
        >
          <Brain className="size-3" />
          AI Mentor
        </Link>
      </div>
    </DashboardWidgetCard>
  );
}
