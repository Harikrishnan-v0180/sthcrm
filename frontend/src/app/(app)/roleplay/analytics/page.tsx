'use client';

import { Suspense, useCallback, useRef, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  BarChart3, Users, Trophy, ChevronRight, TrendingUp,
  Star, Target, Medal, AlertCircle, RefreshCw, Clock,
  ArrowUpRight, ArrowDownRight, Minus, Sparkles,
  SlidersHorizontal, X, ChevronDown, Check,
  Brain, CheckCircle2, XCircle, Zap, UserX, TrendingDown,
} from 'lucide-react';
import { rolePlayApi, projectsApi } from '@/lib/api/client';
import type {
  RolePlayDashboardAnalytics,
  DashboardScoreTrend,
  DashboardBand,
  DashboardCategory,
  DashboardLeaderboardEntry,
  DashboardRecentSession,
  CoachDebriefAnalytics,
  EmployeeDebriefDetail,
} from '@/lib/api/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { RolePlayNav } from '@/components/roleplay/roleplay-nav';

// ── Shared card class (matches spec premium design) ───────────────────────────

const CARD_BASE = [
  'rounded-3xl',
  'border border-slate-200/70',
  'bg-white',
  'shadow-[0_8px_30px_rgba(15,23,42,0.05)]',
  'transition-[box-shadow,border-color,transform]',
  'duration-200',
  'hover:-translate-y-0.5',
  'hover:border-violet-200',
  'hover:shadow-[0_14px_36px_rgba(79,70,229,0.10)]',
].join(' ');

// ── Constants ─────────────────────────────────────────────────────────────────

const BAND_COLORS: Record<string, string> = {
  EXCELLENT:                  '#16a34a',
  VERY_GOOD:                  '#4ade80',
  GOOD:                       '#6366f1',
  DEVELOPING:                 '#f59e0b',
  NEEDS_IMPROVEMENT:          '#f97316',
  CRITICAL_COACHING_REQUIRED: '#dc2626',
  POOR:                       '#dc2626',
  AVERAGE:                    '#f59e0b',
};

type Range = '7d' | '30d' | '90d' | 'all';

const VALID_RANGES: Range[] = ['7d', '30d', '90d', 'all'];
const RANGE_LABELS: Record<Range, string> = {
  '7d': '7 days', '30d': '30 days', '90d': '90 days', 'all': 'All time',
};

// ── Format helpers ────────────────────────────────────────────────────────────

function fmtScore(v: number | null | undefined): string {
  if (v == null) return '—';
  return v.toFixed(v % 1 === 0 ? 0 : 1);
}

function fmtDuration(secs: number | null): string {
  if (secs == null) return '—';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

function fmtDateShort(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function scoreColor(v: number): string {
  if (v >= 80) return 'text-emerald-600';
  if (v >= 60) return 'text-amber-600';
  return 'text-red-600';
}

function scoreBadge(v: number): string {
  if (v >= 80) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (v >= 60) return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-red-200 bg-red-50 text-red-700';
}

function difficultyLabel(d: string): string {
  return d.charAt(0) + d.slice(1).toLowerCase();
}

function langLabel(code: string): string {
  const map: Record<string, string> = {
    'en-IN': 'English', 'hi-IN': 'Hindi', 'te-IN': 'Telugu',
    'ta-IN': 'Tamil', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam',
    'mr-IN': 'Marathi', 'bn-IN': 'Bengali', 'gu-IN': 'Gujarati',
  };
  return map[code] ?? code;
}

// ── Delta badge ───────────────────────────────────────────────────────────────

function DeltaBadge({
  value, unit = '', positiveGood = true,
}: {
  value: number | null | undefined;
  unit?: string;
  positiveGood?: boolean;
}) {
  if (value == null) return <span className="text-xs text-slate-400">No comparison</span>;
  const pos = value > 0;
  const neg = value < 0;
  const good = positiveGood ? pos : neg;
  const bad  = positiveGood ? neg : pos;
  return (
    <span className={cn(
      'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
      good ? 'bg-emerald-500/10 text-emerald-600' :
      bad  ? 'bg-red-500/10 text-red-600' :
             'bg-slate-100 text-slate-500',
    )}>
      {pos && <ArrowUpRight className="size-3" />}
      {neg && <ArrowDownRight className="size-3" />}
      {!pos && !neg && <Minus className="size-3" />}
      {pos ? '+' : ''}{value}{unit}
    </span>
  );
}

// ── Loading skeleton ──────────────────────────────────────────────────────────

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-100', className)} />;
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-8 w-64"><SkeletonBlock className="h-full" /></div>
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0,1,2,3].map(i => (
          <div key={i} className={cn(CARD_BASE, 'p-5 space-y-3')}>
            <SkeletonBlock className="size-9 rounded-xl" />
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-10 w-16" />
            <SkeletonBlock className="h-3 w-28" />
          </div>
        ))}
      </div>
      {/* Charts row */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">
        <div className={cn(CARD_BASE, 'p-5')}><SkeletonBlock className="h-56" /></div>
        <div className={cn(CARD_BASE, 'p-5')}><SkeletonBlock className="h-56" /></div>
      </div>
      {/* Category */}
      <div className={cn(CARD_BASE, 'p-5')}><SkeletonBlock className="h-48" /></div>
      {/* Bottom row */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">
        <div className={cn(CARD_BASE, 'p-5')}><SkeletonBlock className="h-64" /></div>
        <div className={cn(CARD_BASE, 'p-5')}><SkeletonBlock className="h-64" /></div>
      </div>
    </div>
  );
}

// ── Error state ───────────────────────────────────────────────────────────────

function AnalyticsError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={cn(CARD_BASE, 'flex flex-col items-center justify-center gap-4 py-16 text-center')}>
      <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50">
        <AlertCircle className="size-7 text-red-500" />
      </div>
      <div>
        <p className="font-semibold text-slate-800">Unable to load Role-Play analytics</p>
        <p className="mt-1 text-sm text-slate-500">Please retry or change the selected period.</p>
      </div>
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary/90"
      >
        <RefreshCw className="size-4" /> Retry
      </button>
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState({
  icon: Icon = BarChart3,
  title,
  body,
  action,
}: {
  icon?: React.ElementType;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 text-center">
      <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100">
        <Icon className="size-5 text-slate-400" />
      </div>
      <div>
        <p className="text-sm font-medium text-slate-600">{title}</p>
        <p className="mt-0.5 text-xs text-slate-400">{body}</p>
      </div>
      {action}
    </div>
  );
}

// ── KPI Tile ──────────────────────────────────────────────────────────────────

function KpiTile({
  icon, label, value, sub, deltaNode, valueClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  deltaNode?: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className={cn(CARD_BASE, 'p-5')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <div className="flex shrink-0 size-9 items-center justify-center rounded-xl bg-slate-50 border border-slate-100">
          {icon}
        </div>
      </div>
      <p className={cn('mt-3 text-[2.4rem] leading-none font-bold tracking-tight tabular-nums text-slate-900', valueClass)}>
        {value}
      </p>
      <div className="mt-2.5 flex h-5 items-center gap-2">
        {deltaNode}
        {sub && <span className="truncate text-xs text-slate-400">{sub}</span>}
      </div>
    </div>
  );
}

// ── Score Trend Chart ─────────────────────────────────────────────────────────

function ScoreTrendChart({ data }: { data: DashboardScoreTrend[] }) {
  const router = useRouter();
  if (data.length === 0) return (
    <EmptyState
      icon={TrendingUp}
      title="No score trend data yet"
      body="Complete evaluated sessions to start tracking progress."
      action={
        <button
          onClick={() => router.push('/roleplay')}
          className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/20"
        >
          Start New Session
        </button>
      }
    />
  );

  const chartData = data.map(d => ({ label: d.bucketLabel, score: d.averageScore, sessions: d.sessionCount }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
        <defs>
          <linearGradient id="rpScoreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={false} tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={false} tickLine={false}
        />
        <Tooltip
          contentStyle={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          formatter={(v: any, _: any, props: any) => [
            `${v}/100  (${props.payload.sessions} sessions)`, 'Avg Score',
          ]}
        />
        <Area
          type="monotone"
          dataKey="score"
          stroke="#6366f1"
          strokeWidth={2.5}
          fill="url(#rpScoreGrad)"
          dot={{ r: 3, fill: '#6366f1', strokeWidth: 0 }}
          activeDot={{ r: 5, fill: '#6366f1' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── Performance Bands Donut ───────────────────────────────────────────────────

function BandDonut({ data }: { data: DashboardBand[] }) {
  if (data.length === 0) return (
    <EmptyState
      icon={Medal}
      title="No performance distribution yet"
      body="Scores will appear after sessions are evaluated."
    />
  );

  const total = data.reduce((s, d) => s + d.count, 0);
  const chartData = data.map(d => ({
    name: d.label, value: d.count, pct: d.percentage, color: BAND_COLORS[d.band] ?? '#94a3b8',
  }));

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <PieChart width={164} height={164}>
          <Pie
            data={chartData}
            cx={78} cy={78}
            innerRadius={50} outerRadius={74}
            paddingAngle={2}
            dataKey="value"
          >
            {chartData.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Pie>
          <Tooltip
            contentStyle={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 11 }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(v: any, _: any, props: any) => [`${v} sessions  (${props.payload.pct}%)`, props.payload.name]}
          />
        </PieChart>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-slate-900 tabular-nums">{total}</span>
          <span className="text-[10px] text-slate-400">sessions</span>
        </div>
      </div>

      <div className="w-full space-y-1.5">
        {chartData.map((d, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="size-2 flex-shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="flex-1 truncate text-[11px] text-slate-600">{d.name}</span>
            <span className="text-[11px] font-semibold tabular-nums text-slate-700">{d.value}</span>
            <span className="w-9 text-right text-[10px] text-slate-400">{d.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Category Performance ──────────────────────────────────────────────────────

function CategoryChart({ data }: { data: DashboardCategory[] }) {
  if (data.length === 0) return (
    <EmptyState
      icon={Target}
      title="No category performance data yet"
      body="Category scores will appear after an evaluated session."
    />
  );

  const chartData = data.map(d => ({
    name: d.label,
    pct: d.percentage,
    avg: d.averageScore,
    max: d.maximumScore,
  }));

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 34)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 52, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
        <XAxis
          type="number" domain={[0, 100]}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={false} tickLine={false}
          tickFormatter={v => `${v}%`}
        />
        <YAxis
          type="category" dataKey="name" width={100}
          tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false} tickLine={false}
        />
        <Tooltip
          contentStyle={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12 }}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          formatter={(v: any, _: any, props: any) => [
            `${v}%  (${props.payload.avg} / ${props.payload.max})`, 'Score',
          ]}
        />
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Bar dataKey="pct" radius={[0, 6, 6, 0]} maxBarSize={18} label={{ position: 'right', fontSize: 11, fill: '#64748b', formatter: (v: any) => `${v}%` }}>
          {chartData.map((d, i) => (
            <Cell key={i} fill={d.pct >= 80 ? '#16a34a' : d.pct >= 60 ? '#6366f1' : d.pct >= 40 ? '#f59e0b' : '#f97316'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── Insights Bar ──────────────────────────────────────────────────────────────

function InsightsBar({ data }: { data: RolePlayDashboardAnalytics['insights'] }) {
  if (!data.strongestCategory && !data.weakestCategory) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {data.strongestCategoryLabel && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="text-xs text-emerald-700">
            <span className="font-semibold">Strongest:</span> {data.strongestCategoryLabel} — {data.strongestCategoryPct}%
          </span>
        </div>
      )}
      {data.weakestCategoryLabel && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
          <span className="size-2 rounded-full bg-amber-500" />
          <span className="text-xs text-amber-700">
            <span className="font-semibold">Needs work:</span> {data.weakestCategoryLabel} — {data.weakestCategoryPct}%
          </span>
        </div>
      )}
      {data.employeesNeedingCoaching > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2">
          <span className="size-2 rounded-full bg-red-500" />
          <span className="text-xs text-red-700">
            <span className="font-semibold">{data.employeesNeedingCoaching}</span> employee{data.employeesNeedingCoaching > 1 ? 's' : ''} need coaching
          </span>
        </div>
      )}
    </div>
  );
}

// ── Team Leaderboard ──────────────────────────────────────────────────────────

function Leaderboard({ data }: { data: DashboardLeaderboardEntry[] }) {
  if (data.length === 0) return (
    <EmptyState
      icon={Users}
      title="No team ranking data available"
      body="At least one employee must complete the required number of sessions."
    />
  );

  return (
    <div className="divide-y divide-slate-50">
      {/* Header */}
      <div className="grid grid-cols-12 px-4 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        <span className="col-span-1">#</span>
        <span className="col-span-4">Employee</span>
        <span className="col-span-2 text-center">Sessions</span>
        <span className="col-span-2 text-center">Avg</span>
        <span className="col-span-2 text-center">Best</span>
        <span className="col-span-1 text-right">Last</span>
      </div>
      {data.map(m => (
        <div
          key={m.employeeId}
          className="grid grid-cols-12 items-center px-4 py-3 transition-colors hover:bg-slate-50/70"
        >
          <span className={cn(
            'col-span-1 text-sm font-bold',
            m.rank === 1 ? 'text-amber-500' :
            m.rank === 2 ? 'text-slate-400' :
            m.rank === 3 ? 'text-amber-700' : 'text-slate-300',
          )}>
            {m.rank}
          </span>
          <div className="col-span-4 flex min-w-0 items-center gap-2">
            <div className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
              m.rank === 1 ? 'bg-amber-100 text-amber-700' :
              m.rank === 2 ? 'bg-slate-100 text-slate-600' :
              m.rank === 3 ? 'bg-orange-100 text-orange-700' :
                             'bg-slate-50 text-slate-500',
            )}>
              {m.initials}
            </div>
            <p className="truncate text-sm font-medium text-slate-800">{m.employeeName}</p>
          </div>
          <span className="col-span-2 text-center text-sm tabular-nums text-slate-600">{m.sessions}</span>
          <span className={cn('col-span-2 text-center text-sm font-semibold tabular-nums', scoreColor(m.averageScore))}>
            {fmtScore(m.averageScore)}
          </span>
          <span className="col-span-2 flex justify-center">
            <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums', scoreBadge(m.bestScore))}>
              {m.bestScore > 0 ? m.bestScore : '—'}
            </span>
          </span>
          <span className="col-span-1 text-right text-[11px] text-slate-400">{fmtDateShort(m.lastSessionAt)}</span>
        </div>
      ))}
    </div>
  );
}

// ── Recent Sessions ───────────────────────────────────────────────────────────

function RecentSessions({ data }: { data: DashboardRecentSession[] }) {
  const router = useRouter();

  if (data.length === 0) return (
    <EmptyState
      icon={Clock}
      title="No sessions yet"
      body="Start a Role-Play session to begin training."
      action={
        <button
          onClick={() => router.push('/roleplay')}
          className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/20"
        >
          Start New Session
        </button>
      }
    />
  );

  const statusBadge = (s: string, ev: string) => {
    if (s === 'COMPLETED' && ev === 'COMPLETED')
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    if (s === 'COMPLETED' && (ev === 'PENDING' || ev === 'QUEUED' || ev === 'IN_PROGRESS'))
      return 'border-blue-200 bg-blue-50 text-blue-700';
    if (ev === 'FAILED')
      return 'border-red-200 bg-red-50 text-red-700';
    if (s === 'ABANDONED')
      return 'border-slate-200 bg-slate-50 text-slate-500';
    return 'border-slate-200 bg-slate-50 text-slate-500';
  };

  const statusLabel = (s: string, ev: string) => {
    if (s === 'COMPLETED' && ev === 'COMPLETED') return 'Completed';
    if (s === 'COMPLETED' && ev === 'FAILED') return 'Eval Failed';
    if (s === 'COMPLETED') return 'Evaluating';
    if (s === 'ABANDONED') return 'Abandoned';
    return s.charAt(0) + s.slice(1).toLowerCase();
  };

  return (
    <div className="divide-y divide-slate-50">
      {data.map(s => (
        <button
          key={s.id}
          onClick={() => router.push(`/roleplay/result/${s.id}`)}
          className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70"
        >
          {/* Score circle */}
          <div className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums',
            s.overallScore != null ? scoreBadge(s.overallScore) : 'border-slate-100 bg-slate-50 text-slate-400',
          )}>
            {s.overallScore ?? '?'}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800">{s.scenarioName}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {s.employeeName} · {s.personaName} · {langLabel(s.languageCode)} · {difficultyLabel(s.difficulty)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {s.projectName} · {fmtDuration(s.durationSeconds)} · {fmtDateTime(s.completedAt)}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
            <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-medium', statusBadge(s.status, s.evaluationStatus))}>
              {statusLabel(s.status, s.evaluationStatus)}
            </span>
            <ChevronRight className="size-3.5 text-slate-300" />
          </div>
        </button>
      ))}
    </div>
  );
}

// ── Coach Debrief Analytics Section ──────────────────────────────────────────

function CoachDebriefSection({ data: dd }: { data: CoachDebriefAnalytics }) {
  const completionRate = dd.debriefStarted > 0
    ? Math.round((dd.debriefCompleted / dd.debriefStarted) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Brain className="size-5 text-violet-600" />
        <h2 className="text-base font-semibold text-slate-900">AI Coach Debrief</h2>
        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-600 border border-violet-200">
          Coach Analytics
        </span>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className={cn(CARD_BASE, 'p-5')}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Debriefs Started</p>
            <div className="flex shrink-0 size-9 items-center justify-center rounded-xl bg-violet-50 border border-violet-100">
              <Brain className="size-4 text-violet-500" />
            </div>
          </div>
          <p className="mt-3 text-[2.4rem] leading-none font-bold tracking-tight tabular-nums text-slate-900">
            {dd.debriefStarted}
          </p>
          <p className="mt-2.5 text-xs text-slate-400">total sessions</p>
        </div>

        <div className={cn(CARD_BASE, 'p-5')}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Completed</p>
            <div className="flex shrink-0 size-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100">
              <CheckCircle2 className="size-4 text-emerald-500" />
            </div>
          </div>
          <p className="mt-3 text-[2.4rem] leading-none font-bold tracking-tight tabular-nums text-emerald-600">
            {dd.debriefCompleted}
          </p>
          <p className="mt-2.5 text-xs text-slate-400">{completionRate}% completion rate</p>
        </div>

        <div className={cn(CARD_BASE, 'p-5')}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Avg Improvement</p>
            <div className="flex shrink-0 size-9 items-center justify-center rounded-xl bg-blue-50 border border-blue-100">
              <Zap className="size-4 text-blue-500" />
            </div>
          </div>
          <p className={cn('mt-3 text-[2.4rem] leading-none font-bold tracking-tight tabular-nums',
            dd.averageRetryImprovement > 0 ? 'text-emerald-600' : 'text-slate-400')}>
            {dd.averageRetryImprovement > 0 ? `+${dd.averageRetryImprovement}` : '—'}
          </p>
          <p className="mt-2.5 text-xs text-slate-400">pts on retry attempt</p>
        </div>

        <div className={cn(CARD_BASE, 'p-5')}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Need Coaching</p>
            <div className="flex shrink-0 size-9 items-center justify-center rounded-xl bg-amber-50 border border-amber-100">
              <UserX className="size-4 text-amber-500" />
            </div>
          </div>
          <p className={cn('mt-3 text-[2.4rem] leading-none font-bold tracking-tight tabular-nums',
            dd.employeesRequiringHumanCoaching > 0 ? 'text-amber-600' : 'text-slate-400')}>
            {dd.employeesRequiringHumanCoaching}
          </p>
          <p className="mt-2.5 text-xs text-slate-400">recommend human review</p>
        </div>
      </div>

      {/* Employee detail table */}
      {dd.employeeDetails.length > 0 && (
        <Card className={cn(CARD_BASE, 'overflow-hidden')}>
          <CardHeader className="border-b border-slate-100 pb-3 pt-5 px-5">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Users className="size-4 text-violet-500" />
              Employee Debrief Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-50">
              {dd.employeeDetails.slice(0, 10).map((e: EmployeeDebriefDetail) => (
                <div key={e.employeeId} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                    {e.employeeName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{e.employeeName}</p>
                    <p className="text-[11px] text-slate-400">
                      Original: {e.originalScore} pts
                      {e.retryScore != null && ` → Retry: ${e.retryScore} pts`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {e.improvement != null && e.improvement > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
                        <TrendingUp className="size-3" /> +{e.improvement}
                      </span>
                    )}
                    {e.improvement != null && e.improvement < 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-600">
                        <TrendingDown className="size-3" /> {e.improvement}
                      </span>
                    )}
                    {e.coachingCompleted
                      ? <CheckCircle2 className="size-4 text-emerald-400" />
                      : <XCircle className="size-4 text-slate-300" />}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {dd.employeeDetails.length === 0 && (
        <Card className={cn(CARD_BASE, 'overflow-hidden')}>
          <CardContent className="py-10">
            <EmptyState
              icon={Brain}
              title="No debrief data yet"
              body="Employees must complete a role-play session and start an AI Coach Debrief."
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Language options ──────────────────────────────────────────────────────────

const LANGUAGE_OPTIONS = [
  { code: 'en-IN', label: 'English' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'kn-IN', label: 'Kannada' },
  { code: 'ml-IN', label: 'Malayalam' },
  { code: 'mr-IN', label: 'Marathi' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'gu-IN', label: 'Gujarati' },
];

// ── Filter Popover ────────────────────────────────────────────────────────────

interface FilterState {
  projectId: string;
  scenarioId: string;
  languageCode: string;
}

function FilterPopover({
  filters,
  onApply,
}: {
  filters: FilterState;
  onApply: (f: FilterState) => void;
}) {
  const [open, setOpen]     = useState(false);
  const [local, setLocal]   = useState<FilterState>(filters);
  const ref                 = useRef<HTMLDivElement>(null);

  const { data: scenariosData } = useQuery({
    queryKey: ['rp-scenarios'],
    queryFn: () => rolePlayApi.listScenarios(),
    staleTime: 300_000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects-list-filter'],
    queryFn: () => projectsApi.list({ size: 200 }),
    staleTime: 300_000,
  });

  const scenarios = scenariosData?.data ?? [];
  const projects  = projectsData?.data?.content ?? [];

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const activeCount = [filters.projectId, filters.scenarioId, filters.languageCode]
    .filter(Boolean).length;

  const apply = () => { onApply(local); setOpen(false); };
  const clear  = () => { const empty = { projectId: '', scenarioId: '', languageCode: '' }; setLocal(empty); onApply(empty); setOpen(false); };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => { if (!open) setLocal(filters); setOpen(v => !v); }}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          activeCount > 0
            ? 'border-primary/40 bg-primary/8 text-primary'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-800',
        )}
      >
        <SlidersHorizontal className="size-3.5" />
        Filters
        {activeCount > 0 && (
          <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
            {activeCount}
          </span>
        )}
        <ChevronDown className={cn('size-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_32px_rgba(15,23,42,0.12)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filters</span>
            {activeCount > 0 && (
              <button onClick={clear} className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-500 transition-colors">
                <X className="size-3" /> Clear all
              </button>
            )}
          </div>

          <div className="space-y-3">
            {/* Project */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Project</label>
              <div className="relative">
                <select
                  value={local.projectId}
                  onChange={e => setLocal(v => ({ ...v, projectId: e.target.value }))}
                  className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-7 text-xs text-slate-700 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                >
                  <option value="">All projects</option>
                  {projects.map((p: { id: string; name: string }) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2 size-3 text-slate-400" />
              </div>
            </div>

            {/* Scenario */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Scenario</label>
              <div className="relative">
                <select
                  value={local.scenarioId}
                  onChange={e => setLocal(v => ({ ...v, scenarioId: e.target.value }))}
                  className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-7 text-xs text-slate-700 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                >
                  <option value="">All scenarios</option>
                  {scenarios.map((s: { id: string; name: string }) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2 size-3 text-slate-400" />
              </div>
            </div>

            {/* Language */}
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Language</label>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGE_OPTIONS.map(l => (
                  <button
                    key={l.code}
                    onClick={() => setLocal(v => ({ ...v, languageCode: v.languageCode === l.code ? '' : l.code }))}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all',
                      local.languageCode === l.code
                        ? 'border-primary/40 bg-primary/10 text-primary'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300',
                    )}
                  >
                    {local.languageCode === l.code && <Check className="size-2.5" />}
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={apply}
              className="rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-white transition hover:bg-primary/90"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Dashboard Component (uses useSearchParams — must be inside Suspense) ─

function AnalyticsDashboard() {
  const router       = useRouter();
  const searchParams = useSearchParams();

  const rawRange = searchParams.get('range') as Range | null;
  const range: Range = rawRange && VALID_RANGES.includes(rawRange) ? rawRange : '30d';

  // Filters from URL
  const projectId    = searchParams.get('projectId')    ?? '';
  const scenarioId   = searchParams.get('scenarioId')   ?? '';
  const languageCode = searchParams.get('languageCode') ?? '';

  const filters: FilterState = { projectId, scenarioId, languageCode };

  const setRange = useCallback((r: Range) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('range', r);
    router.replace(`/roleplay/analytics?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  const applyFilters = useCallback((f: FilterState) => {
    const params = new URLSearchParams(searchParams.toString());
    if (f.projectId)    params.set('projectId', f.projectId);    else params.delete('projectId');
    if (f.scenarioId)   params.set('scenarioId', f.scenarioId);  else params.delete('scenarioId');
    if (f.languageCode) params.set('languageCode', f.languageCode); else params.delete('languageCode');
    router.replace(`/roleplay/analytics?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['rp-dashboard', range, projectId, scenarioId, languageCode],
    queryFn: () => rolePlayApi.getDashboardAnalytics({
      range,
      projectId:    projectId    || undefined,
      scenarioId:   scenarioId   || undefined,
      languageCode: languageCode || undefined,
    }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const { data: debriefData } = useQuery({
    queryKey: ['rp-coach-debrief-analytics', range],
    queryFn: () => rolePlayApi.getCoachDebriefAnalytics(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const d: RolePlayDashboardAnalytics | undefined = data?.data;
  const dd: CoachDebriefAnalytics | undefined = debriefData?.data;

  return (
    <div className="space-y-5">
      <RolePlayNav />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <BarChart3 className="size-6 text-primary" />
            Role-Play Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Team performance across practice sessions
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Date range pills */}
          <div
            role="group"
            aria-label="Date range filter"
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {VALID_RANGES.map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                aria-pressed={range === r}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  range === r
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>

          {/* Filters */}
          <FilterPopover filters={filters} onApply={applyFilters} />
        </div>
      </div>

      {/* Loading */}
      {isLoading && <AnalyticsSkeleton />}

      {/* Error */}
      {isError && !isLoading && <AnalyticsError onRetry={() => refetch()} />}

      {/* Loaded */}
      {d && !isLoading && (
        <>
          {/* ── KPI tiles ────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              icon={<Trophy className="size-4 text-amber-500" />}
              label="Sessions Completed"
              value={String(d.summary.sessionsCompleted)}
              sub={range === 'all' ? 'all time' : `in last ${RANGE_LABELS[range]}`}
              deltaNode={
                d.summary.comparisonAvailable
                  ? <DeltaBadge value={d.summary.sessionsChangePct} unit="%" />
                  : undefined
              }
            />
            <KpiTile
              icon={<BarChart3 className="size-4 text-primary" />}
              label="Average Score"
              value={d.summary.averageScore > 0 ? fmtScore(d.summary.averageScore) : '—'}
              sub="out of 100"
              valueClass={d.summary.averageScore > 0 ? scoreColor(d.summary.averageScore) : 'text-slate-400'}
              deltaNode={
                d.summary.comparisonAvailable
                  ? <DeltaBadge value={d.summary.averageScoreChangePts} unit=" pts" />
                  : undefined
              }
            />
            <KpiTile
              icon={<Users className="size-4 text-blue-500" />}
              label="Participants"
              value={String(d.summary.participants)}
              sub="team members"
              deltaNode={
                d.summary.comparisonAvailable && d.summary.participantsChange != null
                  ? <DeltaBadge value={d.summary.participantsChange} unit="" />
                  : undefined
              }
            />
            <KpiTile
              icon={<Star className="size-4 text-violet-500" />}
              label="Top Score"
              value={d.summary.topScore != null ? String(d.summary.topScore) : '—'}
              sub={d.summary.topScoreEmployeeName ?? (d.summary.topScore == null ? 'No evaluated sessions' : undefined)}
              valueClass={d.summary.topScore != null && d.summary.topScore > 0 ? scoreColor(d.summary.topScore) : 'text-slate-400'}
            />
          </div>

          {/* ── Score Trend + Performance Bands ──────────────────────────── */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">
            <Card className={cn(CARD_BASE, 'overflow-hidden')}>
              <CardHeader className="pb-2 pt-5 px-5">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <TrendingUp className="size-4 text-primary" />
                  Score Trend
                  <span className="ml-1 text-xs font-normal text-slate-400">
                    {range === '7d' ? 'daily' : range === '90d' ? 'weekly' : range === 'all' ? 'monthly' : 'daily'} average
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-5 pl-1 pr-5">
                <ScoreTrendChart data={d.scoreTrend} />
              </CardContent>
            </Card>

            <Card className={cn(CARD_BASE, 'overflow-hidden')}>
              <CardHeader className="pb-2 pt-5 px-5">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Medal className="size-4 text-amber-500" />
                  Performance Bands
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-5 px-5">
                <BandDonut data={d.performanceBands} />
              </CardContent>
            </Card>
          </div>

          {/* ── Category Performance ──────────────────────────────────────── */}
          <Card className={cn(CARD_BASE, 'overflow-hidden')}>
            <CardHeader className="pb-2 pt-5 px-5">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Target className="size-4 text-emerald-600" />
                Category Performance
                <span className="ml-1 text-xs font-normal text-slate-400">team average % score</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-5 pl-5 pr-14">
              <CategoryChart data={d.categoryPerformance} />
            </CardContent>
          </Card>

          {/* ── Insights ─────────────────────────────────────────────────── */}
          {(d.insights.strongestCategory || d.insights.weakestCategory || d.insights.employeesNeedingCoaching > 0) && (
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-500" />
              <InsightsBar data={d.insights} />
            </div>
          )}

          {/* ── Leaderboard + Recent Sessions ────────────────────────────── */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">

            {/* Leaderboard */}
            <Card className={cn(CARD_BASE, 'overflow-hidden')}>
              <CardHeader className="border-b border-slate-100 pb-3 pt-5 px-5">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Users className="size-4 text-blue-500" />
                  Team Leaderboard
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Leaderboard data={d.leaderboard} />
              </CardContent>
              {d.leaderboard.length > 0 && (
                <div className="border-t border-slate-50 px-5 py-3">
                  <button
                    onClick={() => router.push('/roleplay/history')}
                    className="text-xs font-medium text-primary transition hover:underline"
                  >
                    View All Sessions
                  </button>
                </div>
              )}
            </Card>

            {/* Recent Sessions */}
            <Card className={cn(CARD_BASE, 'overflow-hidden')}>
              <CardHeader className="border-b border-slate-100 pb-3 pt-5 px-5">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Clock className="size-4 text-slate-500" />
                  Recent Sessions
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <RecentSessions data={d.recentSessions} />
              </CardContent>
              {d.recentSessions.length > 0 && (
                <div className="border-t border-slate-50 px-5 py-3">
                  <button
                    onClick={() => router.push('/roleplay/history')}
                    className="text-xs font-medium text-primary transition hover:underline"
                  >
                    View All Sessions
                  </button>
                </div>
              )}
            </Card>
          </div>

          {/* ── Coach Debrief Analytics ───────────────────────────────────── */}
          {dd && <CoachDebriefSection data={dd} />}
        </>
      )}
    </div>
  );
}

// ── Page entry (server-compatible, wraps client component in Suspense) ────────

export default function RolePlayAnalyticsPage() {
  return (
    <Suspense fallback={<div className="space-y-5"><AnalyticsSkeleton /></div>}>
      <AnalyticsDashboard />
    </Suspense>
  );
}
