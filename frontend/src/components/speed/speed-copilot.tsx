'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Download, X, Zap } from 'lucide-react';
import { useAuthStore } from '@/lib/store/auth-store';
import { reportsApi, downloadCsv } from '@/lib/api/client';
import { MarkdownText } from '@/components/shared/markdown-text';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Cell,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  LineChart,
  Line,
  LabelList,
} from 'recharts';

// ── Types ──────────────────────────────────────────────────────────────────

type SpeedStatus = 'offline' | 'asleep' | 'listening' | 'thinking' | 'speaking';

interface ChartBarItem {
  name: string;
  value: number;
  color?: string;
  label?: string;
  leads?: number;
  bookings?: number;
}

interface ChartKpiItem {
  label: string;
  value: string | number;
}

interface LeaderboardItem {
  rank: number;
  name: string;
  leads?: number;
  bookings?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ListRow = Record<string, any>;

interface ChartFunnelItem {
  name: string;
  value: number;
  label?: string;
  percentage?: number;
  color?: string;
}

interface ChartDonutItem {
  name: string;
  value: number;
  color: string;
}

interface ChartLineItem {
  date: string;
  leads?: number;
  visits?: number;
  bookings?: number;
}

interface CanvasPayload {
  title: string;
  subtitle?: string;
  href?: string;
  action_label?: string;
  auto_navigated?: boolean;
  chart_type?: 'bars' | 'kpi' | 'team' | 'leaderboard' | 'list' | 'funnel' | 'donut' | 'line';
  chart_data?:
    | ChartBarItem[]
    | ChartKpiItem[]
    | LeaderboardItem[]
    | ListRow[]
    | ChartFunnelItem[]
    | ChartDonutItem[]
    | ChartLineItem[];
  columns?: string[];
  download?: {
    report_type: string;
    from_date?: string;
    to_date?: string;
    stage?: string;
    source?: string;
  };
}

interface ServerMessage {
  type:
    | 'status'
    | 'audio'
    | 'audio_end'
    | 'show_widget'
    | 'canvas'
    | 'action'
    | 'text'
    | 'wake_detected';
  // status
  status?: SpeedStatus;
  // audio
  data?: string;
  // show_widget
  widget?: string;
  // canvas
  title?: string;
  subtitle?: string;
  href?: string;
  action_label?: string;
  chart_type?: CanvasPayload['chart_type'];
  chart_data?: CanvasPayload['chart_data'];
  columns?: string[];
  download?: CanvasPayload['download'];
  // action
  action?: 'navigate_lead' | 'navigate_page' | 'refresh_page' | 'download_report';
  lead_id?: string;
  page?: string;
  report_type?: string;
  params?: Record<string, string>;
  // text — full rich markdown response for display
  content?: string;
}

// ── Report download helper ─────────────────────────────────────────────────

async function fetchReport(
  report_type: string,
  from_date?: string,
  to_date?: string,
  stage?: string,
  source?: string,
): Promise<Blob | null> {
  const params = { createdFrom: from_date, createdTo: to_date, stage, source };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as any;
  try {
    if (report_type === 'leads') return (await reportsApi.leads(clean)).data as Blob;
    if (report_type === 'pipeline_velocity')
      return (await reportsApi.pipelineVelocity()).data as Blob;
    if (report_type === 'source_performance')
      return (await reportsApi.sourcePerformance(from_date, to_date)).data as Blob;
    if (report_type === 'executive_performance')
      return (await reportsApi.executivePerformance(from_date, to_date)).data as Blob;
    if (report_type === 'site_visits')
      return (await reportsApi.siteVisits(from_date, to_date)).data as Blob;
    if (report_type === 'loss_analysis')
      return (await reportsApi.lossAnalysis(from_date)).data as Blob;
  } catch {
    return null;
  }
  return null;
}

// ── Constants ──────────────────────────────────────────────────────────────

const WS_URL = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL ?? 'ws://127.0.0.1:8000/ws';

const ALLOWED_ROLES = ['SALES_HEAD', 'SUPER_ADMIN'] as const;

const WAKE_KEYWORDS = ['hey speed', 'ok speed', 'okay speed', 'hi speed', ' speed'];

const WIDGET_PAGE: Record<string, string> = {
  // Dashboard
  morningBrief: '/dashboard',
  managerDashboard: '/dashboard',
  pipelineVelocity: '/pipeline',
  executiveDashboard: '/leaderboard',
  warRoom: '/war-room',
  // Pipeline
  getKanban: '/pipeline',
  getPipelineVelocity: '/pipeline',
  // Tasks
  listTasks: '/tasks',
  getOverdueCount: '/tasks',
  getMyDay: '/tasks',
  createTask: '/tasks',
  completeTask: '/tasks',
  // Visits
  listVisits: '/visits',
  createVisit: '/visits',
  // Leads
  listLeads: '/leads',
  getLead: '/leads',
  moveStage: '/pipeline',
  addNote: '/leads',
  assignLead: '/leads',
  // Channel Partners
  listPartners: '/channel-partners',
  listActivePartners: '/channel-partners',
  getPartner: '/channel-partners',
  // Projects
  listProjects: '/admin/projects',
  // Reports
  leadsReport: '/reports',
  executivePerformanceReport: '/reports',
  pipelineVelocityReport: '/reports',
  sourcePerformanceReport: '/reports',
  siteVisitReport: '/reports',
  lossAnalysisReport: '/reports',
  // Gamification
  getRankings: '/leaderboard',
  leaderboard: '/leaderboard',
};

// Orb visual config per active state for Swishy.ai fluid style
const ORB: Record<
  'listening' | 'thinking' | 'speaking',
  { blobs: [string, string, string, string]; glow: string; label: string }
> = {
  listening: {
    blobs: ['#3b82f6', '#8b5cf6', '#6366f1', '#0ea5e9'],
    glow: '0 0 80px 20px rgba(99,102,241,0.4)',
    label: 'LISTENING',
  },
  thinking: {
    blobs: ['#f59e0b', '#f97316', '#ef4444', '#eab308'],
    glow: '0 0 80px 20px rgba(245,158,11,0.4)',
    label: 'THINKING',
  },
  speaking: {
    blobs: ['#10b981', '#06b6d4', '#3b82f6', '#14b8a6'],
    glow: '0 0 80px 20px rgba(16,185,129,0.4)',
    label: 'SPEAKING',
  },
};

// -- Canvas palette -----------------------------------------------------------
const DC = ['#818cf8', '#34d399', '#fbbf24', '#f87171', '#38bdf8', '#a78bfa', '#fb7185', '#a3e635'];

const TOOLTIP_STYLE = {
  contentStyle: {
    background: '#0b0c16',
    border: '1px solid rgba(255,255,255,0.10)',
    borderRadius: 12,
    padding: '8px 14px',
  },
  labelStyle: { color: '#94a3b8', fontSize: 11 },
  itemStyle: { color: '#e2e8f0', fontSize: 12 },
  cursor: { fill: 'rgba(255,255,255,0.03)' },
};

const KPI_ACCENT = [
  { color: '#818cf8', bg: 'rgba(99,102,241,0.13)', border: 'rgba(99,102,241,0.28)' },
  { color: '#34d399', bg: 'rgba(52,211,153,0.11)', border: 'rgba(52,211,153,0.25)' },
  { color: '#fbbf24', bg: 'rgba(251,191,36,0.11)', border: 'rgba(251,191,36,0.25)' },
  { color: '#f87171', bg: 'rgba(248,113,113,0.11)', border: 'rgba(248,113,113,0.25)' },
];

// -- KPI grid -- big coloured cards -------------------------------------------
function CanvasKpiGrid({ data }: { data: ChartKpiItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {data.slice(0, 4).map((item, i) => {
        const a = KPI_ACCENT[i % 4];
        return (
          <div
            key={i}
            className="flex flex-col gap-2.5 rounded-2xl p-5"
            style={{ background: a.bg, border: `1px solid ${a.border}` }}
          >
            <p
              className="text-[10px] font-bold tracking-[0.18em] uppercase"
              style={{ color: a.color }}
            >
              {item.label}
            </p>
            <p className="text-[2.75rem] leading-none font-black tracking-tight text-white">
              {item.value}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// -- Horizontal bar chart (pipeline funnel / velocity) -------------------------
function CanvasBarChart({ data }: { data: ChartBarItem[] }) {
  const h = Math.min(data.length * 52 + 16, 400);
  return (
    <ResponsiveContainer minWidth={1} minHeight={1} width="100%" height={h}>
      <BarChart
        layout="vertical"
        data={data}
        margin={{ top: 4, right: 56, left: 4, bottom: 4 }}
        barCategoryGap="24%"
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={120}
          tick={{ fill: '#94a3b8', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip {...TOOLTIP_STYLE} />
        <Bar
          dataKey="value"
          radius={[0, 10, 10, 0]}
          maxBarSize={30}
          label={{
            position: 'right',
            fill: '#64748b',
            fontSize: 12,
            fontWeight: 600,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter: (v: any) => (v ? v : ''),
          }}
        >
          {data.map((entry, i) => (
            <Cell
              key={i}
              fill={entry.color && entry.color !== '#000000' ? entry.color : DC[i % DC.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// -- Grouped bar chart (team: leads + bookings per exec) -----------------------
function CanvasTeamChart({ data }: { data: ChartBarItem[] }) {
  return (
    <ResponsiveContainer minWidth={1} minHeight={1} width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 4 }} barCategoryGap="30%">
        <XAxis
          dataKey="name"
          tick={{ fill: '#94a3b8', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, color: '#94a3b8', paddingTop: 12 }}
        />
        <Bar dataKey="leads" name="Leads" fill="#818cf8" radius={[5, 5, 0, 0]} maxBarSize={24} />
        <Bar
          dataKey="bookings"
          name="Bookings"
          fill="#34d399"
          radius={[5, 5, 0, 0]}
          maxBarSize={24}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

// -- Leaderboard ---------------------------------------------------------------
const MEDALS = ['\U0001f947', '\U0001f948', '\U0001f949'];

function CanvasLeaderboard({ data }: { data: LeaderboardItem[] }) {
  return (
    <div className="space-y-2">
      {data.map((item, i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-2xl px-4 py-3.5"
          style={{
            background: i === 0 ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${i === 0 ? 'rgba(251,191,36,0.22)' : 'rgba(255,255,255,0.06)'}`,
          }}
        >
          <span className="w-8 text-center text-lg leading-none">
            {i < 3 ? (
              MEDALS[i]
            ) : (
              <span className="text-sm font-bold text-white/25">{item.rank}</span>
            )}
          </span>
          <p className="flex-1 text-sm font-semibold text-white">{item.name}</p>
          <div className="flex items-center gap-3">
            {item.leads !== undefined && (
              <span className="text-xs text-white/35">{item.leads} leads</span>
            )}
            {item.bookings !== undefined && (
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400">
                {item.bookings} booked
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// -- Data table (leads / tasks / visits / partners) ----------------------------
function CanvasDataTable({
  data,
  columns,
  onRowClick,
}: {
  data: ListRow[];
  columns: string[];
  onRowClick?: (row: ListRow) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/8">
      <div
        className="grid bg-white/5 px-5 py-3"
        style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}
      >
        {columns.map((col) => (
          <span
            key={col}
            className="text-[10px] font-bold tracking-[0.15em] text-white/30 uppercase"
          >
            {col}
          </span>
        ))}
      </div>
      {data.map((row, i) => (
        <div
          key={i}
          className={`grid border-t border-white/5 px-5 py-3.5 transition-colors hover:bg-white/[0.06] ${onRowClick ? 'cursor-pointer' : ''}`}
          style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}
          onClick={() => onRowClick?.(row)}
        >
          {columns.map((col) => (
            <span key={col} className="truncate pr-3 text-sm text-white/65">
              {String(row[col] ?? '—')}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// -- Funnel chart (pipeline stages as narrowing horizontal bars) ---------------
function CanvasFunnelChart({ data }: { data: ChartFunnelItem[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-2.5 py-1">
      {data.map((item, i) => {
        const pct = (item.value / max) * 100;
        const color = item.color || DC[i % DC.length];
        return (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-white/70">{item.name}</span>
              <span className="font-bold" style={{ color }}>
                {item.value}
                {item.percentage !== undefined && (
                  <span className="ml-1 font-normal text-white/35">({item.percentage}%)</span>
                )}
              </span>
            </div>
            <div className="h-7 overflow-hidden rounded-lg bg-white/5">
              <motion.div
                className="h-full rounded-lg"
                style={{ background: color, opacity: 0.85 }}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, delay: i * 0.08, ease: 'easeOut' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// -- Donut chart (source/category breakdown) -----------------------------------
const RADIAN = Math.PI / 180;
function CanvasDonutChart({ data }: { data: ChartDonutItem[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex items-center gap-6">
      <ResponsiveContainer minWidth={1} minHeight={1} width={200} height={200}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={88}
            paddingAngle={3}
            dataKey="value"
            labelLine={false}
            label={({ cx, cy, midAngle = 0, innerRadius = 0, outerRadius = 0, value }) => {
              const radius =
                (innerRadius as number) + ((outerRadius as number) - (innerRadius as number)) * 0.5;
              const x = (cx as number) + radius * Math.cos(-midAngle * RADIAN);
              const y = (cy as number) + radius * Math.sin(-midAngle * RADIAN);
              const pct = Math.round(((value as number) / total) * 100);
              if (pct < 8) return null;
              return (
                <text
                  x={x}
                  y={y}
                  fill="white"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11}
                  fontWeight={700}
                >
                  {pct}%
                </text>
              );
            }}
          >
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color || DC[i % DC.length]} />
            ))}
          </Pie>
          <Tooltip
            {...TOOLTIP_STYLE}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any) => [
              `${value} (${Math.round((Number(value) / total) * 100)}%)`,
              '',
            ]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex-1 space-y-2">
        {data.map((item, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: item.color || DC[i % DC.length] }}
            />
            <span className="flex-1 truncate text-xs text-white/65">{item.name}</span>
            <span className="text-xs font-semibold text-white/80">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// -- Line chart (time-series: leads / visits / bookings) ----------------------
function CanvasLineChart({ data }: { data: ChartLineItem[] }) {
  const hasLeads = data.some((d) => d.leads !== undefined);
  const hasVisits = data.some((d) => d.visits !== undefined);
  const hasBookings = data.some((d) => d.bookings !== undefined);
  return (
    <ResponsiveContainer minWidth={1} minHeight={1} width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
        <XAxis
          dataKey="date"
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={7}
          wrapperStyle={{ fontSize: 11, color: '#94a3b8', paddingTop: 10 }}
        />
        {hasLeads && (
          <Line
            type="monotone"
            dataKey="leads"
            name="Leads"
            stroke="#818cf8"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#818cf8' }}
            activeDot={{ r: 5 }}
          >
            <LabelList dataKey="leads" position="top" style={{ fill: '#818cf8', fontSize: 10 }} />
          </Line>
        )}
        {hasVisits && (
          <Line
            type="monotone"
            dataKey="visits"
            name="Visits"
            stroke="#38bdf8"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#38bdf8' }}
            activeDot={{ r: 5 }}
          />
        )}
        {hasBookings && (
          <Line
            type="monotone"
            dataKey="bookings"
            name="Bookings"
            stroke="#34d399"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#34d399' }}
            activeDot={{ r: 5 }}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

// -- SpeedCanvas -- centered modal overlay ------------------------------------

function SpeedCanvas({
  canvas,
  onDismiss,
  onNavigate,
}: {
  canvas: CanvasPayload;
  onDismiss: () => void;
  onNavigate: (href: string) => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);

  // Auto-dismiss after 30 seconds
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSecondsLeft(30);
    /* eslint-enable react-hooks/set-state-in-effect */
    const tick = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    const dismiss = setTimeout(onDismiss, 30_000);
    return () => {
      clearInterval(tick);
      clearTimeout(dismiss);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!canvas.download) return;
    const { report_type, from_date, to_date, stage, source } = canvas.download;
    /* eslint-disable react-hooks/set-state-in-effect */
    setDownloading(true);
    setDownloaded(false);
    /* eslint-enable react-hooks/set-state-in-effect */
    fetchReport(report_type, from_date, to_date, stage, source)
      .then((blob) => {
        if (blob) {
          /* eslint-disable react-hooks/set-state-in-effect */
          setDownloaded(true);
          /* eslint-enable react-hooks/set-state-in-effect */
        }
      })
      .finally(() => {
        /* eslint-disable react-hooks/set-state-in-effect */
        setDownloading(false);
        /* eslint-enable react-hooks/set-state-in-effect */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas.download]);

  const hasChart = Boolean(canvas.chart_type && canvas.chart_data);

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[58] bg-black/70 backdrop-blur-sm"
        onClick={onDismiss}
      />

      {/* Centred card */}
      <div className="pointer-events-none fixed inset-0 z-[59] flex items-center justify-center p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 36 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.93, y: 20 }}
          transition={{ type: 'spring', damping: 22, stiffness: 360 }}
          className="pointer-events-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-3xl shadow-[0_48px_120px_-12px_rgba(0,0,0,0.95)]"
          style={{
            maxHeight: '88vh',
            background: 'linear-gradient(160deg, #0e0f1c 0%, #07080f 100%)',
            border: '1px solid rgba(255,255,255,0.09)',
          }}
        >
          {/* Rainbow accent line */}
          <div className="h-px w-full shrink-0 bg-gradient-to-r from-violet-500/0 via-sky-400 via-violet-400 to-emerald-400/0" />

          {/* Header */}
          <div className="flex shrink-0 items-center gap-4 px-7 py-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-500/30">
              <Zap size={15} className="text-white" fill="white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-white">{canvas.title}</p>
              {canvas.subtitle && <p className="text-xs text-white/40">{canvas.subtitle}</p>}
            </div>
            <div className="relative shrink-0">
              <svg className="absolute inset-0 -rotate-90" width="32" height="32">
                <circle
                  cx="16"
                  cy="16"
                  r="13"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="2"
                />
                <circle
                  cx="16"
                  cy="16"
                  r="13"
                  fill="none"
                  stroke="rgba(139,92,246,0.6)"
                  strokeWidth="2"
                  strokeDasharray={`${2 * Math.PI * 13}`}
                  strokeDashoffset={`${2 * Math.PI * 13 * (1 - secondsLeft / 15)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s linear' }}
                />
              </svg>
              <button
                onClick={onDismiss}
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-white/30 transition-colors hover:bg-white/8 hover:text-white/70"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Body (scrollable) */}
          <div className="flex-1 overflow-y-auto px-7 pb-2">
            {hasChart && (
              <div className="space-y-5 pb-5">
                {canvas.chart_type === 'kpi' && (
                  <CanvasKpiGrid data={canvas.chart_data as ChartKpiItem[]} />
                )}
                {canvas.chart_type === 'bars' && (
                  <CanvasBarChart data={canvas.chart_data as ChartBarItem[]} />
                )}
                {canvas.chart_type === 'team' && (
                  <CanvasTeamChart data={canvas.chart_data as ChartBarItem[]} />
                )}
                {canvas.chart_type === 'leaderboard' && (
                  <CanvasLeaderboard data={canvas.chart_data as LeaderboardItem[]} />
                )}
                {canvas.chart_type === 'list' && canvas.columns && (
                  <CanvasDataTable
                    data={canvas.chart_data as ListRow[]}
                    columns={canvas.columns}
                    onRowClick={(row) => {
                      const id = row.id || row.lead_id;
                      const base = canvas.href || '/leads';
                      onNavigate(id ? `${base}/${id}` : base);
                      onDismiss();
                    }}
                  />
                )}
                {canvas.chart_type === 'funnel' && (
                  <CanvasFunnelChart data={canvas.chart_data as ChartFunnelItem[]} />
                )}
                {canvas.chart_type === 'donut' && (
                  <CanvasDonutChart data={canvas.chart_data as ChartDonutItem[]} />
                )}
                {canvas.chart_type === 'line' && (
                  <CanvasLineChart data={canvas.chart_data as ChartLineItem[]} />
                )}
              </div>
            )}
            {!hasChart && canvas.subtitle && (
              <p className="pb-5 text-sm leading-relaxed text-white/55">{canvas.subtitle}</p>
            )}
          </div>

          {/* Footer */}
          {(canvas.href || canvas.download) && (
            <div
              className="flex shrink-0 gap-3 px-7 py-5"
              style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}
            >
              {canvas.href && (
                <button
                  onClick={() => {
                    onNavigate(canvas.href!);
                    onDismiss();
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <ExternalLink size={13} />
                  {canvas.action_label ?? 'Open in CRM'}
                </button>
              )}
              {canvas.download && (
                <button
                  disabled={downloading}
                  onClick={() => {
                    if (!canvas.download) return;
                    const { report_type, from_date, to_date, stage, source } = canvas.download;
                    setDownloading(true);
                    fetchReport(report_type, from_date, to_date, stage, source)
                      .then((blob) => {
                        if (blob) downloadCsv(blob, `${report_type}-report.csv`);
                      })
                      .finally(() => setDownloading(false));
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
                >
                  <Download size={13} />
                  {downloading ? 'Downloading…' : downloaded ? 'Download again' : 'Download CSV'}
                </button>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </>
  );
}

// ── SpeedCopilot ───────────────────────────────────────────────────────────

export function SpeedCopilot() {
  'use no memo';
  const { user } = useAuthStore();
  const router = useRouter();

  const allowed = ALLOWED_ROLES.includes((user?.role ?? '') as (typeof ALLOWED_ROLES)[number]);

  const [status, setStatus] = useState<SpeedStatus>('asleep');
  const [transcript, setTranscript] = useState('');
  const [canvas, setCanvas] = useState<CanvasPayload | null>(null);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const retryDelay = useRef(1_000);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Auto-return to asleep if no command received within LISTEN_TIMEOUT_MS
  const listenTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // OpenWakeWord binary audio streaming
  const owwRef = useRef<{
    ctx: AudioContext;
    proc: ScriptProcessorNode;
    stream: MediaStream;
  } | null>(null);
  const LISTEN_TIMEOUT_MS = 15_000;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Fix 4: audio queue for streaming chunks
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);
  const audioEndPendingRef = useRef(false);
  const playNextChunkRef = useRef<() => void>(() => {});

  // Fix 4: drain the audio queue; fires done only when queue empty + audio_end received
  const playNextChunk = useCallback(() => {
    const cb = playNextChunkRef.current;
    if (audioQueueRef.current.length > 0) {
      const chunk = audioQueueRef.current.shift()!;
      const audio = new Audio(`data:audio/mpeg;base64,${chunk}`);
      audioRef.current = audio;
      audio.onended = cb;
      audio.onerror = cb;
      audio.play().catch(cb);
    } else if (audioEndPendingRef.current) {
      audioEndPendingRef.current = false;
      isPlayingRef.current = false;
      audioRef.current = null;
      setStatus('asleep');
      setTimeout(() => initSpeechRef.current(), 600);
    } else {
      isPlayingRef.current = false;
    }
  }, []);
  useEffect(() => { playNextChunkRef.current = playNextChunk; }, [playNextChunk]);

  const showCanvas = useCallback((payload: CanvasPayload) => {
    setCanvas(payload);
  }, []);

  const dismissCanvas = useCallback(() => {
    canvasTimer.current && clearTimeout(canvasTimer.current);
    setCanvas(null);
  }, []);

  // ── OpenWakeWord binary streaming ──────────────────────────────────────

  const stopOwwStreaming = useCallback(() => {
    if (!owwRef.current) return;
    const { ctx, proc, stream } = owwRef.current;
    try {
      proc.disconnect();
    } catch {
      /* ignore */
    }
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {
      /* ignore */
    });
    owwRef.current = null;
  }, []);

  const startOwwStreaming = useCallback(async (ws: WebSocket) => {
    if (owwRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      // Request 16kHz to match OWW expectation; browser may honour or not
      const ctx = new AudioContext({ sampleRate: 16000 });
      const source = ctx.createMediaStreamSource(stream);
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const float32 = e.inputBuffer.getChannelData(0);
        const int16 = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
          int16[i] = Math.max(-32768, Math.min(32767, Math.round(float32[i] * 32767)));
        }
        ws.send(int16.buffer);
      };
      source.connect(proc);
      proc.connect(ctx.destination);
      owwRef.current = { ctx, proc, stream };
    } catch {
      // mic denied or AudioContext unavailable — OWW simply won't fire; Web Speech fallback still active
    }
  }, []);

  // ── Speech Recognition ─────────────────────────────────────────────────

  const webrtcIdRef = useRef<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);

  const startVoiceSession = useCallback(async () => {
    if (pcRef.current) return;
    setStatus('listening');

    // Stop OWW binary streaming — mic will be reclaimed by WebRTC
    stopOwwStreaming();

    // Abort local speech recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (e) => {
        const audio = document.createElement('audio');
        audio.srcObject = e.streams[0];
        audio.autoplay = true;
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const webrtc_id = crypto.randomUUID();
      webrtcIdRef.current = webrtc_id;

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const token = localStorage.getItem('accessToken');
        wsRef.current.send(JSON.stringify({ type: 'init_webrtc', token, webrtc_id }));
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SPEED_AI_HTTP_URL || 'http://localhost:8000'}/webrtc/offer`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sdp: pc.localDescription?.sdp,
            type: pc.localDescription?.type,
            webrtc_id: webrtc_id,
          }),
        },
      );

      const answer = await res.json();
      if (pc.signalingState !== 'closed') {
        await pc.setRemoteDescription(answer);
      }
    } catch (err) {
      console.error('FastRTC WebRTC Error:', err);
      setStatus('offline');
    }
  }, []);

  const stopVoiceSession = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.getSenders().forEach((sender) => {
        if (sender.track) sender.track.stop();
      });
      pcRef.current.close();
      pcRef.current = null;
    }
    setStatus('asleep');
    setTimeout(() => initSpeechRef.current(), 600);
  }, []);

  const initSpeech = useCallback(() => {
    if (typeof window === 'undefined') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition: any = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let text = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        text += event.results[i][0].transcript;
      }
      text = text.toLowerCase();

      setStatus((cur) => {
        if (cur === 'thinking' || cur === 'speaking') return cur;

        if (cur === 'offline' || cur === 'asleep') {
          if (WAKE_KEYWORDS.some((kw) => text.includes(kw))) {
            setTimeout(() => startVoiceSession(), 0);
            return 'listening';
          }
        }
        return cur;
      });
    };

    recognition.onend = () => {
      setTimeout(() => {
        if (recognitionRef.current === recognition) {
          try {
            recognition.start();
          } catch {
            /* ignore */
          }
        }
      }, 800);
    };

    try {
      recognition.start();
    } catch {
      /* ignore */
    }
    recognitionRef.current = recognition;
  }, [dismissCanvas]);

  // Stable ref so the ws.onmessage closure can call initSpeech
  const initSpeechRef = useRef(initSpeech);

  // ── WebSocket ──────────────────────────────────────────────────────────
  const connectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    if (!allowed) return;
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) return;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = async () => {
      retryDelay.current = 1_000;
      // Server expects type:'init' to set the JWT; 'auth' was a bug
      ws.send(JSON.stringify({ type: 'init', token }));

      // If webrtc was already active during reconnect
      if (webrtcIdRef.current) {
        ws.send(JSON.stringify({ type: 'init_webrtc', token, webrtc_id: webrtcIdRef.current }));
      }

      // Start OWW binary audio streaming — server detects "Hey Speed"
      startOwwStreaming(ws);
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }

      // ── status ──────────────────────────────────────────────────────────
      if (msg.type === 'status' && msg.status) {
        if (msg.status === 'asleep') {
          setAnalysisText(null);
          stopVoiceSession();
        } else {
          setStatus(msg.status);
        }

        // ── show_widget → auto-navigate ─────────────────────────────────────
      } else if (msg.type === 'show_widget' && msg.widget) {
        // Read page from message or fallback to mapping
        const page = msg.page || WIDGET_PAGE[msg.widget];
        if (page) setTimeout(() => router.push(page), 300);

        // ── canvas → floating info card ─────────────────────────────────────
      } else if (msg.type === 'canvas' && msg.title) {
        showCanvas({
          title: msg.title,
          subtitle: msg.subtitle,
          href: msg.href,
          action_label: msg.action_label,
          chart_type: msg.chart_type,
          chart_data: msg.chart_data,
          columns: msg.columns,
          download: msg.download,
        });

        // ── audio → streaming chunk (Fix 4) ────────────────────────────────
      } else if (msg.type === 'audio' && msg.data) {
        audioQueueRef.current.push(msg.data);
        if (!isPlayingRef.current) {
          isPlayingRef.current = true;
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
          }
          setStatus('speaking');
          playNextChunk();
        }

        // ── text → full rich markdown response for display ──────────────────
      } else if (msg.type === 'text' && msg.content) {
        setAnalysisText(msg.content);

        // ── audio_end → all chunks sent; fire done when queue drains ────────
      } else if (msg.type === 'audio_end') {
        audioEndPendingRef.current = true;
        if (!isPlayingRef.current) {
          audioEndPendingRef.current = false;
          setStatus('asleep');
          setTimeout(() => initSpeechRef.current(), 600);
        }

        // ── wake_detected → OWW detected "Hey Speed" on server ──────────────
      } else if (msg.type === 'wake_detected') {
        stopOwwStreaming();
        setTimeout(() => startVoiceSession(), 0);

        // ── action → imperative browser command ─────────────────────────────
      } else if (msg.type === 'action' && msg.action) {
        if (msg.action === 'navigate_lead' && msg.lead_id) {
          setTimeout(() => router.push(`/leads/${msg.lead_id}`), 300);
        } else if (msg.action === 'navigate_page' && msg.page) {
          setTimeout(() => router.push(msg.page!), 300);
        } else if (msg.action === 'refresh_page') {
          setTimeout(() => router.refresh(), 600);
        } else if (msg.action === 'download_report' && msg.report_type) {
          const { report_type, params = {} } = msg;
          fetchReport(report_type, params.from_date, params.to_date, params.stage, params.source)
            .then((blob) => {
              if (blob) downloadCsv(blob, `${report_type}-report.csv`);
            })
            .catch(() => null);
        }
      }
    };

    ws.onerror = () => setStatus('offline');

    ws.onclose = () => {
      setStatus('offline');
      wsRef.current = null;
      retryTimer.current = setTimeout(() => {
        retryDelay.current = Math.min(retryDelay.current * 2, 30_000);
        connectRef.current();
      }, retryDelay.current);
    };
  }, [allowed, router, showCanvas, startOwwStreaming, stopOwwStreaming]);
  useEffect(() => { connectRef.current = connect; }, [connect]);

  useEffect(() => {
    connect();
    initSpeech();
    return () => {
      retryTimer.current && clearTimeout(retryTimer.current);
      canvasTimer.current && clearTimeout(canvasTimer.current);
      listenTimeoutRef.current && clearTimeout(listenTimeoutRef.current);
      stopOwwStreaming();
      wsRef.current?.close();
      recognitionRef.current?.abort();
      audioRef.current?.pause();
      if (pcRef.current) {
        pcRef.current.getSenders().forEach((s) => s.track && s.track.stop());
        pcRef.current.close();
      }
      if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    };
  }, [connect, initSpeech]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (status === 'asleep') setTranscript('');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [status]);

  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const token = localStorage.getItem('accessToken');
      if (token)
        wsRef.current.send(
          JSON.stringify({ type: 'init_webrtc', token, webrtc_id: crypto.randomUUID() }),
        );
    }
  }, [user]);

  // DPDPA / data-processing disclosure — show once on first activation
  useEffect(() => {
    if (!allowed) return;
    if (status === 'listening' && typeof window !== 'undefined') {
      const seen = localStorage.getItem('speed_ai_consent_v1');
      /* eslint-disable react-hooks/set-state-in-effect */
      if (!seen) setShowDisclosure(true);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [status, allowed]);

  function acceptDisclosure() {
    localStorage.setItem('speed_ai_consent_v1', '1');
    setShowDisclosure(false);
    // Persist consent server-side for audit (fire-and-forget)
    const token = localStorage.getItem('accessToken');
    if (token) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL ?? ''}/users/me/speed-ai-consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: 'speed_ai_consent_v1' }),
      }).catch(() => null);
    }
  }

  // Fix 2: re-send JWT every 20 min so server never holds an expired token
  useEffect(() => {
    if (!allowed) return;
    const interval = setInterval(
      () => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const token = localStorage.getItem('accessToken');
          if (token)
            wsRef.current.send(
              JSON.stringify({ type: 'init_webrtc', token, webrtc_id: crypto.randomUUID() }),
            );
        }
      },
      20 * 60 * 1000,
    );
    return () => clearInterval(interval);
  }, [allowed]);

  // Morning brief: triggered by dashboard once per day via custom event
  useEffect(() => {
    if (!allowed) return;
    const handler = () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'voice_command', text: 'give me my morning brief' }),
        );
      }
    };
    window.addEventListener('speed:morning-brief', handler);
    return () => window.removeEventListener('speed:morning-brief', handler);
  }, [allowed]);

  if (!allowed) return null;

  const isActive = status === 'listening' || status === 'thinking' || status === 'speaking';
  const cfg = isActive ? ORB[status as keyof typeof ORB] : null;

  return (
    <>
      {/* ── One-time data-processing disclosure (DPDPA / GDPR) ────────── */}
      {showDisclosure && (
        <div className="fixed inset-0 z-[200] flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/40" onClick={acceptDisclosure} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-900">Before Speed AI listens</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Your voice is transcribed by{' '}
              <span className="font-medium">Google&apos;s Speech API</span> (Chrome Web Speech) and
              your query is processed by <span className="font-medium">Groq AI</span> and{' '}
              <span className="font-medium">Anthropic Claude</span>. No audio recordings are
              retained. Conversation history is pruned after every session.
            </p>
            <button
              onClick={acceptDisclosure}
              className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-700"
            >
              Got it, continue
            </button>
          </div>
        </div>
      )}

      {/* ── Speed Canvas — full right-side panel ──── */}
      <AnimatePresence>
        {canvas && (
          <SpeedCanvas
            canvas={canvas}
            onDismiss={dismissCanvas}
            onNavigate={(href) => router.push(href)}
          />
        )}
      </AnimatePresence>

      {/* ── Analysis bubble — persists above the orb after speaking ─── */}
      <AnimatePresence>
        {analysisText && (
          <motion.div
            key="analysis-bubble"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            className="scrollbar-hide fixed bottom-56 left-1/2 z-[55] max-h-[55vh] w-[min(480px,90vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-indigo-500/20 bg-slate-950/80 px-5 py-4 text-left shadow-[0_0_30px_rgba(99,102,241,0.15)] backdrop-blur-3xl"
          >
            <MarkdownText className="text-[13px] leading-relaxed text-white/90 [&_blockquote]:border-white/30 [&_blockquote]:text-white/60 [&_code]:bg-white/10 [&_code]:text-white/80 [&_h1]:text-white [&_h2]:text-white [&_h3]:text-white [&_pre]:bg-white/10 [&_strong]:text-white">
              {analysisText}
            </MarkdownText>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Orb + transcript + label ─────────────────────────────────────── */}
      <AnimatePresence>
        {isActive && cfg && (
          <motion.div
            key="speed-active"
            initial={{ opacity: 0, y: 60, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 60, scale: 0.85 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="fixed bottom-8 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-5"
          >
            {/* Transcript chip */}
            <AnimatePresence mode="wait">
              {transcript && status === 'thinking' && (
                <motion.div
                  key="transcript"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                  className="max-w-xs rounded-full border border-white/10 bg-black/60 px-4 py-1.5 text-center shadow-xl backdrop-blur-xl"
                >
                  <p className="text-xs text-white/40">{transcript}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Premium Fluid Mesh Orb */}
            <div className="relative flex items-center justify-center">
              {/* Outer pulsing rings for ambient energy */}
              {[0, 1].map((i) => (
                <motion.span
                  key={`ring-${i}`}
                  className="absolute rounded-full"
                  style={{
                    width: 120 + i * 40,
                    height: 120 + i * 40,
                    background: `radial-gradient(circle, ${cfg.blobs[0]}15, transparent 70%)`,
                    border: `1px solid ${cfg.blobs[0]}20`,
                  }}
                  animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.1, 0.6] }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    delay: i * 0.5,
                    ease: 'easeInOut',
                  }}
                />
              ))}

              {/* The Core Fluid Orb */}
              <motion.div
                className="relative z-10 h-[100px] w-[100px] overflow-hidden rounded-full border border-white/20 bg-black/40 backdrop-blur-xl"
                style={{
                  boxShadow: `inset 0 0 20px rgba(255,255,255,0.15), ${cfg.glow}`,
                }}
                animate={
                  status === 'thinking'
                    ? { scale: [1, 1.05, 1], rotate: 360 }
                    : status === 'listening'
                      ? { scale: [1, 1.1, 1] }
                      : { scale: [1, 1.03, 1] }
                }
                transition={
                  status === 'thinking'
                    ? { duration: 4, repeat: Infinity, ease: 'linear' }
                    : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }
                }
              >
                {/* Fluid inner blobs simulating shader particles */}
                {cfg.blobs.map((color, i) => {
                  const isEven = i % 2 === 0;
                  return (
                    <motion.div
                      key={`blob-${i}`}
                      className="absolute rounded-full mix-blend-screen blur-[12px]"
                      style={{ background: color, width: '75%', height: '75%' }}
                      animate={{
                        x: isEven ? ['-30%', '30%', '-30%'] : ['30%', '-30%', '30%'],
                        y: i < 2 ? ['-30%', '30%', '-30%'] : ['30%', '-30%', '30%'],
                        scale: [1, 1.4, 1],
                      }}
                      transition={{
                        duration: 3 + i,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        delay: i * 0.4,
                      }}
                    />
                  );
                })}
                {/* Specular highlight */}
                <div className="absolute inset-0 z-20 rounded-full bg-gradient-to-br from-white/30 via-transparent to-transparent" />
              </motion.div>
            </div>

            <motion.span
              className="text-[10px] font-semibold tracking-[0.25em] text-white/40 uppercase"
              animate={{ opacity: [0.4, 0.9, 0.4] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              {cfg.label}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
