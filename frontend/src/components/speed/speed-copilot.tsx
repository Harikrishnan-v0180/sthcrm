'use client';

import { useWakeWordWatchdog } from '@/hooks/useWakeWordWatchdog';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ExternalLink, Download, Mic, X, Zap } from 'lucide-react';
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
    | 'wake_detected'
    | 'error';
  status?: SpeedStatus;
  data?: string;
  widget?: string;
  title?: string;
  subtitle?: string;
  href?: string;
  action_label?: string;
  chart_type?: CanvasPayload['chart_type'];
  chart_data?: CanvasPayload['chart_data'];
  columns?: string[];
  download?: CanvasPayload['download'];
  action?: 'navigate_lead' | 'navigate_page' | 'refresh_page' | 'download_report';
  lead_id?: string;
  page?: string;
  report_type?: string;
  params?: Record<string, string>;
  content?: string;
  message?: string;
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

const WS_URL = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL ?? 'ws://127.0.0.1:8001/ws';

function playAudio(chunks: string[]) {
  if (!chunks.length) return;
  try {
    const binary = atob(chunks.join(''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.play().catch(() => {});
  } catch {}
}

function speakFallback(text: string) {
  if (!window.speechSynthesis || !text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.1;
  window.speechSynthesis.speak(u);
  // ponytail: browser TTS fallback, server edge-tts preferred
}

const ALLOWED_ROLES = ['SALES_HEAD', 'SUPER_ADMIN'] as const;

const WIDGET_PAGE: Record<string, string> = {
  morningBrief: '/dashboard',
  managerDashboard: '/dashboard',
  pipelineVelocity: '/pipeline',
  executiveDashboard: '/leaderboard',
  warRoom: '/war-room',
  getKanban: '/pipeline',
  getPipelineVelocity: '/pipeline',
  listTasks: '/tasks',
  getOverdueCount: '/tasks',
  getMyDay: '/tasks',
  createTask: '/tasks',
  completeTask: '/tasks',
  listVisits: '/visits',
  createVisit: '/visits',
  listLeads: '/leads',
  getLead: '/leads',
  moveStage: '/pipeline',
  addNote: '/leads',
  assignLead: '/leads',
  listPartners: '/channel-partners',
  listActivePartners: '/channel-partners',
  getPartner: '/channel-partners',
  listProjects: '/admin/projects',
  leadsReport: '/reports',
  executivePerformanceReport: '/reports',
  pipelineVelocityReport: '/reports',
  sourcePerformanceReport: '/reports',
  siteVisitReport: '/reports',
  lossAnalysisReport: '/reports',
  getRankings: '/leaderboard',
  leaderboard: '/leaderboard',
};

// Orb visual config per active state for Swishy.ai fluid style
const ORB: Record<
  'listening' | 'thinking' | 'speaking',
  { blobs: [string, string, string, string]; glow: string; label: string }
> = {
  listening: {
    blobs: ['#5B5CEB', '#818cf8', '#6366f1', '#a78bfa'],
    glow: '0 0 80px 20px rgba(91,92,235,0.4)',
    label: 'LISTENING',
  },
  thinking: {
    blobs: ['#FF6B35', '#FF8557', '#f59e0b', '#f97316'],
    glow: '0 0 80px 20px rgba(255,107,53,0.4)',
    label: 'THINKING',
  },
  speaking: {
    blobs: ['#10b981', '#06b6d4', '#5B5CEB', '#14b8a6'],
    glow: '0 0 80px 20px rgba(16,185,129,0.4)',
    label: 'SPEAKING',
  },
};

// -- Canvas palette -----------------------------------------------------------
const DC = ['#5B5CEB', '#34d399', '#fbbf24', '#f87171', '#38bdf8', '#a78bfa', '#fb7185', '#a3e635'];

const TOOLTIP_STYLE = {
  contentStyle: {
    background: '#FFFFFF',
    border: '1px solid rgba(0,0,0,0.06)',
    borderRadius: 12,
    padding: '8px 14px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
  },
  labelStyle: { color: '#86868b', fontSize: 11 },
  itemStyle: { color: '#1d1d1f', fontSize: 12 },
  cursor: { fill: 'rgba(0,0,0,0.02)' },
};

const KPI_ACCENT = [
  { color: '#5B5CEB', bg: 'rgba(91,92,235,0.08)', border: 'rgba(91,92,235,0.2)' },
  { color: '#34d399', bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.2)' },
  { color: '#fbbf24', bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.2)' },
  { color: '#f87171', bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.2)' },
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
            className="flex flex-col gap-2 rounded-2xl p-5"
            style={{ background: a.bg, border: `1px solid ${a.border}` }}
          >
            <p
              className="text-[10px] font-bold tracking-[0.18em] uppercase"
              style={{ color: a.color }}
            >
              {item.label}
            </p>
            <p className="text-[2.75rem] leading-none font-black tracking-tight text-[#1d1d1f]">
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
          tick={{ fill: '#86868b', fontSize: 12 }}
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
            fill: '#86868b',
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
          tick={{ fill: '#86868b', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#a1a1a6', fontSize: 10 }} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, color: '#86868b', paddingTop: 12 }}
        />
        <Bar dataKey="leads" name="Leads" fill="#5B5CEB" radius={[5, 5, 0, 0]} maxBarSize={24} />
        <Bar dataKey="bookings" name="Bookings" fill="#34d399" radius={[5, 5, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// -- Leaderboard ---------------------------------------------------------------
const MEDALS = ['\u{1F947}', '\u{1F948}', '\u{1F949}'];

function CanvasLeaderboard({ data }: { data: LeaderboardItem[] }) {
  return (
    <div className="space-y-2">
      {data.map((item, i) => {
        const isGold = i === 0;
        return (
          <div
            key={i}
            className="flex items-center gap-4 rounded-2xl px-4 py-3.5"
            style={{
              background: isGold ? 'rgba(251,191,36,0.06)' : '#F6F6F8',
              border: `1px solid ${isGold ? 'rgba(251,191,36,0.2)' : 'rgba(0,0,0,0.04)'}`,
            }}
          >
            <span className="w-8 text-center text-lg leading-none">
              {i < 3 ? (
                MEDALS[i]
              ) : (
                <span className="text-sm font-bold text-[#a1a1a6]">{item.rank}</span>
              )}
            </span>
            <p className="flex-1 text-sm font-semibold text-[#1d1d1f]">{item.name}</p>
            <div className="flex items-center gap-3">
              {item.leads !== undefined && (
                <span className="text-xs text-[#a1a1a6]">{item.leads} leads</span>
              )}
              {item.bookings !== undefined && (
                <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-600">
                  {item.bookings} booked
                </span>
              )}
            </div>
          </div>
        );
      })}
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
    <div className="overflow-hidden rounded-2xl border border-[rgba(0,0,0,0.04)]">
      <div
        className="grid bg-[#F6F6F8] px-5 py-3"
        style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}
      >
        {columns.map((col) => (
          <span
            key={col}
            className="text-[10px] font-bold tracking-[0.15em] text-[#a1a1a6] uppercase"
          >
            {col}
          </span>
        ))}
      </div>
      {data.map((row, i) => (
        <div
          key={i}
          className={`grid border-t border-[rgba(0,0,0,0.04)] px-5 py-3.5 transition-colors hover:bg-[#F6F6F8] ${onRowClick ? 'cursor-pointer' : ''}`}
          style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}
          onClick={() => onRowClick?.(row)}
        >
          {columns.map((col) => (
            <span key={col} className="truncate pr-3 text-sm text-[#86868b]">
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
              <span className="font-medium text-[#86868b]">{item.name}</span>
              <span className="font-bold text-[#1d1d1f]">
                {item.value}
                {item.percentage !== undefined && (
                  <span className="ml-1 font-normal text-[#a1a1a6]">({item.percentage}%)</span>
                )}
              </span>
            </div>
            <div className="h-7 overflow-hidden rounded-lg bg-[#F6F6F8]">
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
                  fill="#FFFFFF"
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
            <span className="flex-1 truncate text-xs text-[#86868b]">{item.name}</span>
            <span className="text-xs font-semibold text-[#1d1d1f]">{item.value}</span>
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
          tick={{ fill: '#86868b', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#a1a1a6', fontSize: 10 }} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={7}
          wrapperStyle={{ fontSize: 11, color: '#86868b', paddingTop: 10 }}
        />
        {hasLeads && (
          <Line
            type="monotone"
            dataKey="leads"
            name="Leads"
            stroke="#5B5CEB"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#5B5CEB' }}
            activeDot={{ r: 5 }}
          >
            <LabelList dataKey="leads" position="top" style={{ fill: '#5B5CEB', fontSize: 10 }} />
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
  const [secondsLeft, setSecondsLeft] = useState(30);

  useEffect(() => {
    setSecondsLeft(30);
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
    setDownloading(true);
    fetchReport(report_type, from_date, to_date, stage, source)
      .then((blob) => {
        if (blob) downloadCsv(blob, `${report_type}-report.csv`);
      })
      .finally(() => setDownloading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas.download]);

  const hasChart = Boolean(canvas.chart_type && canvas.chart_data);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[58] bg-black/40 backdrop-blur-sm"
        onClick={onDismiss}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Canvas"
        className="pointer-events-none fixed inset-0 z-[59] flex items-center justify-center p-4 sm:p-8"
        onKeyDown={(e) => e.key === 'Escape' && onDismiss()}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 36 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.93, y: 20 }}
          transition={{ type: 'spring', damping: 22, stiffness: 360 }}
          className="pointer-events-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-[32px] bg-white shadow-[0_32px_80px_-8px_rgba(0,0,0,0.15)]"
          style={{
            maxHeight: '88vh',
            border: '1px solid rgba(0,0,0,0.04)',
          }}
        >
          {/* Accent bar */}
          <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[#5B5CEB] via-[#818cf8] to-[#FF8557]" />

          {/* Header */}
          <div className="flex shrink-0 items-center gap-4 px-7 py-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5B5CEB] shadow-sm">
              <Zap size={15} className="text-white" fill="white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-[#1d1d1f]">{canvas.title}</p>
              {canvas.subtitle && <p className="text-xs text-[#86868b]">{canvas.subtitle}</p>}
            </div>
            <div className="relative shrink-0">
              <svg className="absolute inset-0 -rotate-90" width="32" height="32">
                <circle
                  cx="16" cy="16" r="13"
                  fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="2"
                />
                <circle
                  cx="16" cy="16" r="13"
                  fill="none" stroke="#5B5CEB" strokeWidth="2"
                  strokeDasharray={`${2 * Math.PI * 13}`}
                  strokeDashoffset={`${2 * Math.PI * 13 * (1 - secondsLeft / 15)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s linear' }}
                />
              </svg>
              <button
                onClick={onDismiss}
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#a1a1a6] transition-colors hover:bg-[#F6F6F8] hover:text-[#1d1d1f]"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Body */}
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
              <p className="pb-5 text-sm leading-relaxed text-[#86868b]">{canvas.subtitle}</p>
            )}
          </div>

          {/* Footer */}
          {(canvas.href || canvas.download) && (
            <div
              className="flex shrink-0 gap-3 px-7 py-5"
              style={{ borderTop: '1px solid rgba(0,0,0,0.04)' }}
            >
              {canvas.href && (
                <button
                  onClick={() => {
                    onNavigate(canvas.href!);
                    onDismiss();
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-[rgba(0,0,0,0.04)] bg-white px-4 py-2.5 text-sm font-medium text-[#86868b] transition-all hover:bg-[#F6F6F8] hover:text-[#1d1d1f] shadow-sm"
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
                  className="flex flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#5B5CEB] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#4a4ad6] disabled:opacity-40 shadow-sm shadow-[#5B5CEB]/20"
                >
                  <Download size={13} />
                  {downloading ? 'Downloading…' : 'Download CSV'}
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
  const pathname = usePathname();
  const isRoleplaySession = pathname.startsWith('/roleplay/session');

  const allowed = ALLOWED_ROLES.includes((user?.role ?? '') as (typeof ALLOWED_ROLES)[number]);

  const [status, setStatus] = useState<SpeedStatus>('asleep');
  const [transcript, setTranscript] = useState('');
  const [canvas, setCanvas] = useState<CanvasPayload | null>(null);

  const showCanvas = useCallback((payload: CanvasPayload) => {
    setCanvas(payload);
  }, []);

  const dismissCanvas = useCallback(() => {
    setCanvas(null);
  }, []);

  // Refs to avoid closure dependencies on handleWakeWord
  const statusRef = useRef(status);
  statusRef.current = status;
  const activeListeningRef = useRef<{
    accumulated: string;
    silenceTimer: NodeJS.Timeout | null;
    recog: any;
    closed: boolean;
    setStatus: (s: SpeedStatus) => void;
    setTranscript: (t: string) => void;
    startWatching: (() => void) | null;
  } | null>(null);

  const startListeningRef = useRef<() => void>(() => {});
  const stopListeningRef = useRef<() => void>(() => {});
  const wsRef = useRef<WebSocket | null>(null);
  const audioChunksRef = useRef<string[]>([]);
  const sendQueryRef = useRef<(text: string) => void>(() => {});

  const handleWakeWord = useCallback(
    (detected: string) => {
      if (statusRef.current !== 'asleep') return;

      const cleaned = detected
        .replace(/^(hey\s+)?(ok|okay|hi)?\s*(speed|jarvis)[\s,]*/i, '')
        .trim();
      if (cleaned) {
        sendQueryRef.current(cleaned);
        return;
      }

      stopListeningRef.current();

      setStatus('listening');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) {
        startListeningRef.current();
        setStatus('asleep');
        return;
      }

      const ctx = {
        accumulated: '',
        silenceTimer: null as NodeJS.Timeout | null,
        recog: null as any,
        closed: false,
        setStatus,
        setTranscript: setTranscript as (t: string) => void,
        startWatching: startListeningRef.current,
      };
      activeListeningRef.current = ctx;

      const done = () => {
        if (ctx.closed) return;
        ctx.closed = true;
        if (ctx.silenceTimer) clearTimeout(ctx.silenceTimer);
        try { ctx.recog?.abort(); } catch {}
        const q = ctx.accumulated.trim();
        if (q) {
          sendQueryRef.current(q);
        } else {
          setStatus('asleep');
          ctx.startWatching?.();
        }
      };

      const recog = new SR();
      ctx.recog = recog;
      recog.continuous = true;
      recog.interimResults = false;
      recog.lang = 'en-IN';

      recog.onresult = (e: any) => {
        let latest = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            latest += e.results[i][0].transcript;
          }
        }
        if (latest) {
          ctx.accumulated += (ctx.accumulated ? '. ' : '') + latest.trim();
          if (ctx.silenceTimer) clearTimeout(ctx.silenceTimer);
          ctx.silenceTimer = setTimeout(done, 4000);  // ponytail: 4s pause before auto-send
        }
      };

      recog.onerror = () => done();
      recog.onend = () => done();
      recog.start();
    },
    [],
  );

  const { startWatching, stopWatching } = useWakeWordWatchdog(
    ['hey speed', 'speed', 'ok speed'],
    handleWakeWord,
  );

  startListeningRef.current = startWatching;
  stopListeningRef.current = stopWatching;

  sendQueryRef.current = (text: string) => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setStatus('asleep');
      return;
    }

    setStatus('thinking');
    setTranscript(text);

    wsRef.current?.close();

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    audioChunksRef.current = [];

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'init', token }));
      ws.send(JSON.stringify({ type: 'voice_command', text }));
    };

    ws.onmessage = (event) => {
      try {
        const msg: ServerMessage = JSON.parse(event.data);
        switch (msg.type) {
          case 'status':
            if (msg.status) setStatus(msg.status);
            if (msg.status === 'asleep') ws.close();
            break;
          case 'text':
            if (msg.content) setTranscript(msg.content);
            break;
          case 'audio':
            if (msg.data) audioChunksRef.current.push(msg.data);
            break;
          case 'audio_end':
            if (audioChunksRef.current.length) {
              playAudio(audioChunksRef.current);
            } else if (transcript) {
              speakFallback(transcript);
            }
            audioChunksRef.current = [];
            break;
          case 'canvas':
            setCanvas({
              title: msg.title ?? '',
              subtitle: msg.subtitle,
              href: msg.href,
              action_label: msg.action_label,
              chart_type: msg.chart_type,
              chart_data: msg.chart_data,
              columns: msg.columns,
              download: msg.download,
            });
            break;
          case 'action':
            switch (msg.action) {
              case 'navigate_page':
                if (msg.page) router.push(msg.page);
                break;
              case 'navigate_lead':
                if (msg.lead_id) router.push(`/leads/${msg.lead_id}`);
                break;
              case 'refresh_page':
                router.refresh();
                break;
              case 'download_report':
                if (msg.report_type) {
                  fetchReport(
                    msg.report_type,
                    msg.params?.from_date,
                    msg.params?.to_date,
                    msg.params?.stage,
                    msg.params?.source,
                  ).then((blob) => {
                    if (blob) downloadCsv(blob, `${msg.report_type}-report.csv`);
                  });
                }
                break;
            }
            break;
          case 'error':
            console.error('[Speed WS]', msg.message);
            ws.close();
            break;
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      window.dispatchEvent(new Event('speed:query-done'));
    };

    ws.onerror = () => {
      ws.close();
    };
  };

  useEffect(() => {
    const handler = () => {
      setStatus('asleep');
      startWatching();
    };
    window.addEventListener('speed:query-done', handler);
    return () => window.removeEventListener('speed:query-done', handler);
  }, [startWatching]);

  useEffect(() => {
    return () => {
      const ctx = activeListeningRef.current;
      if (ctx && !ctx.closed) {
        ctx.closed = true;
        if (ctx.silenceTimer) clearTimeout(ctx.silenceTimer);
        try { ctx.recog?.abort(); } catch {}
      }
      wsRef.current?.close();
    };
  }, []);

  // Stop wake-word mic whenever we're on an immersive voice page (roleplay session)
  useEffect(() => {
    if (isRoleplaySession) {
      stopWatching();
    }
  }, [isRoleplaySession, stopWatching]);

  useEffect(() => {
    if (isRoleplaySession) return;
    const handler = () => {
      startWatching();
    };
    document.addEventListener('click', handler, { once: true });
    document.addEventListener('keydown', handler, { once: true });
    return () => {
      document.removeEventListener('click', handler);
      document.removeEventListener('keydown', handler);
      stopWatching();
    };
  }, [startWatching, stopWatching, isRoleplaySession]);

  if (!allowed) return null;

  const isActive = status === 'listening' || status === 'thinking' || status === 'speaking';
  const cfg = isActive ? ORB[status as keyof typeof ORB] : null;

  return (
    <>
      <AnimatePresence>
        {canvas && (
          <SpeedCanvas
            canvas={canvas}
            onDismiss={dismissCanvas}
            onNavigate={(href) => router.push(href)}
          />
        )}
      </AnimatePresence>

      {/* ponytail: floating mic button to re-enable wake word after denial or manual stop */}
      {!isActive && !isRoleplaySession && (
        <button
          onClick={() => { startListeningRef.current(); }}
          className="fixed bottom-6 right-6 z-[60] flex size-12 items-center justify-center rounded-full border border-border bg-card shadow-lg transition-all hover:bg-secondary active:scale-95"
          aria-label="Enable voice"
          title="Click to enable Hey Speed voice"
        >
          <Mic size={18} className="text-muted-foreground" />
        </button>
      )}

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
            <AnimatePresence mode="wait">
              {transcript && status === 'thinking' && (
                <motion.div
                  key="transcript"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                  className="max-w-xs rounded-full border border-[rgba(0,0,0,0.04)] bg-white/90 px-4 py-1.5 text-center shadow-xl backdrop-blur-xl"
                >
                  <p className="text-xs text-[#86868b]">{transcript}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative flex items-center justify-center">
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

              <motion.div
                className="relative z-10 h-[100px] w-[100px] overflow-hidden rounded-full border border-white/20 bg-black/40 backdrop-blur-xl"
                style={{ boxShadow: `inset 0 0 20px rgba(255,255,255,0.15), ${cfg.glow}` }}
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
                <div className="absolute inset-0 z-20 rounded-full bg-gradient-to-br from-white/30 via-transparent to-transparent" />
              </motion.div>
            </div>

            <motion.span
              className="text-[10px] font-semibold tracking-[0.25em] uppercase"
              style={{ color: cfg.blobs[0] }}
              animate={{ opacity: [0.6, 1, 0.6] }}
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
