'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/auth-store';
import { dashboardApi, reportsApi, downloadCsv } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
  ComposedChart,
  Line,
} from 'recharts';
import type { PieLabelRenderProps } from 'recharts';
import {
  Users,
  GitBranch,
  BarChart3,
  TrendingUp,
  MapPin,
  XCircle,
  Download,
  Loader2,
  CalendarDays,
  Target,
  Phone,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import type {
  FunnelStage,
  SourceMix,
  ExecutiveConversion,
  StageVelocity,
  StageCount,
} from '@/lib/api/types';

// ── Brand-aligned chart palette ────────────────────────────────────────
const C = [
  '#D51F2B', // brand-red
  '#252A57', // brand-navy
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#ec4899', // pink
];

const MANAGER_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER']);

type Period = 'today' | 'week' | 'month';

// ── Shared custom tooltip ──────────────────────────────────────────────
function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-lg">
      {label != null && <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span
            className="inline-block size-2 rounded-full"
            style={{ background: p.color ?? C[i] }}
          />
          <span className="text-xs text-foreground/80">
            {p.name && <span className="font-medium">{p.name}: </span>}
            {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── KPI card ──────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  accent: string;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute top-0 right-0 h-20 w-20 translate-x-4 -translate-y-4 rounded-full opacity-8"
        style={{ background: accent }}
      />
      <CardContent className="pt-5">
        <div
          className="mb-3 inline-flex size-9 items-center justify-center rounded-lg"
          style={{ background: `${accent}18` }}
        >
          <Icon className="size-4" style={{ color: accent }} />
        </div>
        <p className="text-2xl font-bold tracking-tight text-foreground">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

// ── Pipeline funnel (horizontal bars) ─────────────────────────────────
function PipelineFunnelChart({ data, loading }: { data?: FunnelStage[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="bg-rose-50 flex size-7 items-center justify-center rounded-lg">
            <GitBranch className="text-rose-600 size-3.5" />
          </div>
          <CardTitle className="text-sm font-semibold">Pipeline Funnel</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">Active leads by stage</p>
      </CardHeader>
      <CardContent>
        {loading || !data ? (
          <Skeleton className="h-52 w-full rounded-lg" />
        ) : (
          <ResponsiveContainer minHeight={1} width="99%" height={220}>
            <BarChart
              layout="vertical"
              data={data}
              margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="displayName"
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
                width={90}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f9fafb' }} />
              <Bar dataKey="count" name="Leads" radius={[0, 6, 6, 0]} maxBarSize={22}>
                {data.map((entry, i) => (
                  <Cell
                    key={entry.stage}
                    fill={entry.color && entry.color !== '#000000' ? entry.color : C[i % C.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ── Lead source donut ─────────────────────────────────────────────────
const RADIAN = Math.PI / 180;
function renderCustomLabel(props: PieLabelRenderProps) {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
  if (
    cx == null ||
    cy == null ||
    midAngle == null ||
    innerRadius == null ||
    outerRadius == null ||
    percent == null ||
    percent < 0.05
  )
    return null;
  const r = Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) * 0.5;
  const x = Number(cx) + r * Math.cos(-Number(midAngle) * RADIAN);
  const y = Number(cy) + r * Math.sin(-Number(midAngle) * RADIAN);
  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight={600}
    >
      {(Number(percent) * 100).toFixed(0)}%
    </text>
  );
}

function LeadSourceDonut({ data, loading }: { data?: SourceMix[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-blue-50">
            <BarChart3 className="size-3.5 text-blue-600" />
          </div>
          <CardTitle className="text-sm font-semibold">Lead Source Mix</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">Where your leads come from</p>
      </CardHeader>
      <CardContent>
        {loading || !data ? (
          <Skeleton className="h-52 w-full rounded-lg" />
        ) : (
          <ResponsiveContainer minHeight={1} width="99%" height={220}>
            <PieChart>
              <Pie
                data={data}
                dataKey="count"
                nameKey="source"
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={44}
                labelLine={false}
                label={renderCustomLabel}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={C[i % C.length]} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as SourceMix;
                  return (
                    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-lg">
                      <p className="text-xs font-semibold text-foreground">
                        {d.source || 'Unknown'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {d.count} leads · {d.percentage.toFixed(1)}%
                      </p>
                    </div>
                  );
                }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(value) => (
                  <span className="text-xs text-muted-foreground">{value || 'Unknown'}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ── Stage velocity (avg days in stage) ────────────────────────────────
function fmtDuration(secs: number | null): string {
  if (secs === null || secs === 0) return '–';
  const h = secs / 3600;
  if (h < 24) return `${h.toFixed(1)}h`;
  return `${(h / 24).toFixed(1)}d`;
}

function StageVelocityChart({ data, loading }: { data?: StageVelocity[]; loading: boolean }) {
  const chartData = (data ?? [])
    .filter((s) => s.avgTimeSeconds !== null && s.avgTimeSeconds > 0)
    .map((s) => ({
      ...s,
      avgHours: s.avgTimeSeconds ? +(s.avgTimeSeconds / 3600).toFixed(1) : 0,
    }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-amber-50">
            <CalendarDays className="size-3.5 text-amber-600" />
          </div>
          <CardTitle className="text-sm font-semibold">Stage Velocity</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">Average time leads spend in each stage</p>
      </CardHeader>
      <CardContent>
        {loading || !data ? (
          <Skeleton className="h-52 w-full rounded-lg" />
        ) : chartData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-muted-foreground">
            No velocity data yet
          </div>
        ) : (
          <ResponsiveContainer minHeight={1} width="99%" height={220}>
            <BarChart
              layout="vertical"
              data={chartData}
              margin={{ top: 0, right: 56, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
                unit="h"
              />
              <YAxis
                type="category"
                dataKey="displayName"
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
                width={90}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as StageVelocity & { avgHours: number };
                  return (
                    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-lg">
                      <p className="text-xs font-semibold text-foreground">{label}</p>
                      <p className="text-xs text-muted-foreground">
                        Avg time: {fmtDuration(d.avgTimeSeconds)}
                      </p>
                      <p className="text-xs text-muted-foreground">Leads: {d.leadCount}</p>
                      {d.conversionToNextPct > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Conversion to next: {d.conversionToNextPct.toFixed(1)}%
                        </p>
                      )}
                    </div>
                  );
                }}
                cursor={{ fill: '#f9fafb' }}
              />
              <Bar dataKey="avgHours" name="Avg hours" radius={[0, 6, 6, 0]} maxBarSize={22}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={C[i % C.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ── Team conversion (bars + line) ────────────────────────────────────
function TeamConversionChart({
  data,
  loading,
}: {
  data?: ExecutiveConversion[];
  loading: boolean;
}) {
  const chartData = (data ?? []).map((e) => ({
    name: e.userName.split(' ')[0],
    leads: e.totalLeads,
    bookings: e.bookedLeads,
    rate: +e.conversionRate.toFixed(1),
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-50">
            <TrendingUp className="size-3.5 text-emerald-600" />
          </div>
          <CardTitle className="text-sm font-semibold">Team Conversion</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">Leads vs bookings per executive</p>
      </CardHeader>
      <CardContent>
        {loading || !data ? (
          <Skeleton className="h-52 w-full rounded-lg" />
        ) : chartData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-muted-foreground">
            No executive data
          </div>
        ) : (
          <ResponsiveContainer minHeight={1} width="99%" height={220}>
            <ComposedChart data={chartData} margin={{ top: 8, right: 24, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
                unit="%"
                domain={[0, 100]}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f9fafb' }} />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>}
              />
              <Bar
                yAxisId="left"
                dataKey="leads"
                name="Total Leads"
                fill="#252A57"
                radius={[4, 4, 0, 0]}
                maxBarSize={20}
              />
              <Bar
                yAxisId="left"
                dataKey="bookings"
                name="Bookings"
                fill="#D51F2B"
                radius={[4, 4, 0, 0]}
                maxBarSize={20}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="rate"
                name="Conv. Rate %"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ fill: '#10b981', r: 3 }}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ── Executive stage bars ──────────────────────────────────────────────
function ExecutiveStageBars({ data }: { data: StageCount[] }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="bg-rose-50 flex size-7 items-center justify-center rounded-lg">
            <GitBranch className="text-rose-600 size-3.5" />
          </div>
          <CardTitle className="text-sm font-semibold">My Active Leads by Stage</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer minHeight={1} width="99%" height={200}>
          <BarChart data={data} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis
              dataKey="displayName"
              tick={{ fontSize: 11, fill: '#6b7280' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f9fafb' }} />
            <Bar dataKey="count" name="Leads" radius={[4, 4, 0, 0]} maxBarSize={32}>
              {data.map((_, i) => (
                <Cell key={i} fill={C[i % C.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// ── Target progress bar ───────────────────────────────────────────────
function TargetBar({
  monthly,
  target,
  progress,
}: {
  monthly: number;
  target: number;
  progress: number;
}) {
  const pct = Math.min(progress, 100);
  const barColor = pct >= 100 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#D51F2B';
  return (
    <Card className="overflow-hidden">
      <CardContent className="pt-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-rose-50 flex size-7 items-center justify-center rounded-lg">
              <Target className="text-rose-600 size-3.5" />
            </div>
            <span className="text-sm font-semibold text-foreground">Monthly Booking Target</span>
          </div>
          <div className="flex items-center gap-1 text-sm font-bold text-foreground">
            <ArrowUpRight className="size-3.5 text-emerald-500" />
            {monthly}
            <span className="text-xs font-normal text-muted-foreground">/ {target || '–'}</span>
          </div>
        </div>
        <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${pct}%`, background: barColor }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {pct.toFixed(0)}% of target achieved this month
        </p>
      </CardContent>
    </Card>
  );
}

// ── Date helpers ──────────────────────────────────────────────────────
function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function rangeForPeriod(p: Period): { from: string; to: string } {
  const today = new Date();
  const to = toISODate(today);
  if (p === 'today') {
    return { from: to, to };
  }
  if (p === 'week') {
    const d = new Date(today);
    d.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1)); // Monday
    return { from: toISODate(d), to };
  }
  // month
  const d = new Date(today.getFullYear(), today.getMonth(), 1);
  return { from: toISODate(d), to };
}

// ── Main page ─────────────────────────────────────────────────────────
export default function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const isManager = user ? MANAGER_ROLES.has(user.role) : false;
  const [period, setPeriod] = useState<Period>('month');
  const initialRange = rangeForPeriod('month');
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [csvOpen, setCsvOpen] = useState(false);

  function handlePeriod(p: Period) {
    setPeriod(p);
    const r = rangeForPeriod(p);
    setFrom(r.from);
    setTo(r.to);
  }

  const warRoomQuery = useQuery({
    queryKey: ['war-room'],
    queryFn: () => dashboardApi.warRoom().then((r) => r.data),
    staleTime: 60_000,
  });

  const managerQuery = useQuery({
    queryKey: ['manager-dashboard', from, to],
    queryFn: () => dashboardApi.manager(from, to).then((r) => r.data),
    enabled: isManager,
    staleTime: 60_000,
  });

  const executiveQuery = useQuery({
    queryKey: ['executive-dashboard'],
    queryFn: () => dashboardApi.executive().then((r) => r.data),
    enabled: !isManager,
    staleTime: 60_000,
  });

  const velocityQuery = useQuery({
    queryKey: ['pipeline-velocity', from, to],
    queryFn: () => dashboardApi.pipelineVelocity(from, to).then((r) => r.data),
    staleTime: 60_000,
  });

  const wr = warRoomQuery.data;
  const mgr = managerQuery.data;
  const exec = executiveQuery.data;
  const vel = velocityQuery.data;
  const loading = isManager
    ? warRoomQuery.isLoading || managerQuery.isLoading
    : executiveQuery.isLoading;

  // All manager KPIs use rangeStats so they update with the date range
  const periodLabel =
    period === 'today'
      ? 'Today'
      : period === 'week'
        ? 'This Week'
        : period === 'month'
          ? 'This Month'
          : 'In Range';

  const kpis: { label: string; value: string | number; icon: LucideIcon; accent: string }[] =
    isManager
      ? [
          {
            label: `New Leads ${periodLabel}`,
            value: mgr?.rangeStats.leads ?? '–',
            icon: Users,
            accent: '#D51F2B',
          },
          {
            label: `Site Visits ${periodLabel}`,
            value: mgr?.rangeStats.visits ?? '–',
            icon: MapPin,
            accent: '#252A57',
          },
          {
            label: `Calls ${periodLabel}`,
            value: mgr?.rangeStats.calls ?? '–',
            icon: Phone,
            accent: '#3b82f6',
          },
          {
            label: 'Connect Rate',
            value: mgr?.rangeStats.calls
              ? `${((mgr.rangeStats.callsConnected / mgr.rangeStats.calls) * 100).toFixed(1)}%`
              : '–',
            icon: TrendingUp,
            accent: '#10b981',
          },
        ]
      : [
          {
            label: 'Tasks Due Today',
            value: exec?.tasksDueToday ?? '–',
            icon: CalendarDays,
            accent: '#D51F2B',
          },
          {
            label: 'Visits This Week',
            value: exec?.siteVisitsThisWeek ?? '–',
            icon: MapPin,
            accent: '#252A57',
          },
          {
            label: 'Bookings This Month',
            value: exec?.bookingsThisMonth ?? '–',
            icon: Target,
            accent: '#3b82f6',
          },
          {
            label: 'Conversion (30d)',
            value: exec ? `${(exec.conversionRateLast30Days * 100).toFixed(1)}%` : '–',
            icon: TrendingUp,
            accent: '#10b981',
          },
        ];

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Analytics & Reports
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Live pipeline data · updated every minute
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {/* Period quick-select — drives both KPI cards AND chart date range */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted p-1">
            {(['today', 'week', 'month'] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => handlePeriod(p)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-all',
                  period === p
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {p === 'today' ? 'Today' : p === 'week' ? 'This Week' : 'This Month'}
              </button>
            ))}
          </div>
          {/* Custom date range — clears the period preset */}
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2">
            <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.target.value);
                setPeriod('' as Period);
              }}
              className="bg-transparent text-xs text-foreground outline-none"
            />
            <span className="text-xs text-muted-foreground">→</span>
            <input
              type="date"
              value={to}
              min={from}
              max={toISODate(new Date())}
              onChange={(e) => {
                setTo(e.target.value);
                setPeriod('' as Period);
              }}
              className="bg-transparent text-xs text-foreground outline-none"
            />
          </div>
        </div>
      </div>

      {/* ── KPI strip ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))
          : kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>

      {/* ── Manager charts ── */}
      {isManager && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PipelineFunnelChart data={mgr?.pipelineFunnel} loading={managerQuery.isLoading} />
            <LeadSourceDonut data={mgr?.leadSourceMix} loading={managerQuery.isLoading} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <StageVelocityChart data={vel?.stages} loading={velocityQuery.isLoading} />
            <TeamConversionChart
              data={mgr?.conversionByExecutive}
              loading={managerQuery.isLoading}
            />
          </div>
          {wr && (
            <TargetBar
              monthly={wr.monthlyBookings}
              target={wr.monthlyTarget}
              progress={wr.targetProgress}
            />
          )}
        </>
      )}

      {/* ── Executive chart ── */}
      {!isManager && exec && exec.activeLeadsByStage.length > 0 && (
        <ExecutiveStageBars data={exec.activeLeadsByStage} />
      )}

      {/* ── CSV Downloads (collapsible) ── */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <button
          onClick={() => setCsvOpen((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-muted"
        >
          <div>
            <p className="text-sm font-semibold text-foreground">Download Raw CSV Reports</p>
            <p className="text-xs text-muted-foreground">
              Export for Excel, Google Sheets, or BI tools · also available via Speed AI voice
            </p>
          </div>
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-slate-400 transition-transform duration-200',
              csvOpen && 'rotate-180',
            )}
          />
        </button>
        {csvOpen && (
          <div className="grid grid-cols-1 gap-3 border-t border-border p-4 md:grid-cols-2 lg:grid-cols-3">
            <LeadsReportCard />
            <SimpleReportCard
              title="Pipeline Velocity"
              description="Average time per stage and conversion rates between stages"
              icon={GitBranch}
              filename="pipeline-velocity-report"
              fetchFn={() => reportsApi.pipelineVelocity()}
            />
            <DateRangeReportCard
              title="Source Performance"
              description="Lead count and percentage by source for a date range"
              icon={BarChart3}
              filename="source-performance-report"
              fetchFn={(from, to) => reportsApi.sourcePerformance(from, to)}
            />
            {isManager && (
              <DateRangeReportCard
                title="Executive Performance"
                description="Conversion rate per executive for a date range"
                icon={TrendingUp}
                filename="executive-performance-report"
                fetchFn={(from, to) => reportsApi.executivePerformance(from, to)}
              />
            )}
            <DateRangeReportCard
              title="Site Visit Report"
              description="All site visits with status, outcome, and executive details"
              icon={MapPin}
              filename="site-visit-report"
              fetchFn={(from, to) => reportsApi.siteVisits(from, to)}
            />
            <DateRangeReportCard
              title="Loss Analysis"
              description="Grouped loss reasons with counts for lost leads"
              icon={XCircle}
              filename="loss-analysis-report"
              fetchFn={(from) => reportsApi.lossAnalysis(from)}
              singleDate
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ── CSV download sub-components (unchanged functionality) ─────────────
function LeadsReportCard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      reportsApi.leads({
        createdFrom: from ? new Date(from).toISOString() : undefined,
        createdTo: to ? new Date(to).toISOString() : undefined,
      }),
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `leads-report-${dateStamp()}.csv`);
      toast.success('Leads report downloaded');
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Users className="text-rose-600 size-4" />
          <CardTitle className="text-sm">Leads Report</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>
          <Button
            className="h-8 w-full text-xs"
            variant="secondary"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-1.5 size-3 animate-spin" />
            ) : (
              <Download className="mr-1.5 size-3" />
            )}
            Download CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SimpleReportCard({
  title,
  description: _description,
  icon: Icon,
  filename,
  fetchFn,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  filename: string;
  fetchFn: () => Promise<{ data: unknown }>;
}) {
  const mutation = useMutation({
    mutationFn: fetchFn,
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `${filename}-${dateStamp()}.csv`);
      toast.success(`${title} downloaded`);
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Icon className="text-rose-600 size-4" />
          <CardTitle className="text-sm">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <Button
          className="h-8 w-full text-xs"
          variant="secondary"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <Loader2 className="mr-1.5 size-3 animate-spin" />
          ) : (
            <Download className="mr-1.5 size-3" />
          )}
          Download CSV
        </Button>
      </CardContent>
    </Card>
  );
}

function DateRangeReportCard({
  title,
  description: _description,
  icon: Icon,
  filename,
  fetchFn,
  singleDate = false,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  filename: string;
  fetchFn: (from?: string, to?: string) => Promise<{ data: unknown }>;
  singleDate?: boolean;
}) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      fetchFn(
        from ? new Date(from).toISOString() : undefined,
        singleDate ? undefined : to ? new Date(to).toISOString() : undefined,
      ),
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `${filename}-${dateStamp()}.csv`);
      toast.success(`${title} downloaded`);
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Icon className="text-rose-600 size-4" />
          <CardTitle className="text-sm">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className={singleDate ? '' : 'grid grid-cols-2 gap-2'}>
            <div>
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            {!singleDate && (
              <div>
                <Label className="text-xs">To</Label>
                <Input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            )}
          </div>
          <Button
            className="h-8 w-full text-xs"
            variant="secondary"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-1.5 size-3 animate-spin" />
            ) : (
              <Download className="mr-1.5 size-3" />
            )}
            Download CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}
