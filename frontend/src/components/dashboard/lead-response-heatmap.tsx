'use client';

import { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { cn } from '@/lib/utils';
import { useLeadResponseHeatmap } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';
import { AlertCircle } from 'lucide-react';

// ── Metric options ─────────────────────────────────────────────────────────

type Metric =
  | 'FRT' | 'AVG_RESPONSE_HOURS'
  | 'CONTACT_RATE' | 'QUALIFICATION_RATE' | 'SITE_VISIT_RATE'
  | 'BOOKING_CONVERSION' | 'MISSED_SLA' | 'LEAD_VOLUME';

type ViewMode = 'DAY_HOUR' | 'SOURCE_HOUR' | 'TEAM_DAY' | 'EMPLOYEE_DAY' | 'PROJECT_DAY';

const METRICS: { value: Metric; label: string }[] = [
  { value: 'FRT',                label: 'Resp. Time' },
  { value: 'CONTACT_RATE',       label: 'Contact %' },
  { value: 'QUALIFICATION_RATE', label: 'Qualify %' },
  { value: 'SITE_VISIT_RATE',    label: 'Visit %' },
  { value: 'BOOKING_CONVERSION', label: 'Booking %' },
  { value: 'MISSED_SLA',         label: 'SLA Miss' },
  { value: 'LEAD_VOLUME',        label: 'Volume' },
  { value: 'AVG_RESPONSE_HOURS', label: 'Avg Hours' },
];

const VIEW_MODES: { value: ViewMode; label: string }[] = [
  { value: 'DAY_HOUR',     label: 'Day × Hour' },
  { value: 'SOURCE_HOUR',  label: 'Source × Hour' },
  { value: 'TEAM_DAY',     label: 'Team × Day' },
  { value: 'EMPLOYEE_DAY', label: 'Employee × Day' },
  { value: 'PROJECT_DAY',  label: 'Project × Day' },
];

// ── Severity colour palette ────────────────────────────────────────────────

const SEVERITY_COLOR: Record<string, string> = {
  GOOD:     '#16a34a',
  NORMAL:   '#5b5ceb',
  WARNING:  '#f59e0b',
  CRITICAL: '#ef4444',
  NO_DATA:  '#f0f0f2',
};

// ── Sizing constants ───────────────────────────────────────────────────────

// Fixed pixel height per row so cells are a consistent, readable size.
const CELL_H = 30;
// Padding around the chart grid (inside the ECharts canvas).
const PAD_TOP = 8;

export function LeadResponseHeatmap() {
  const [metric,   setMetric]   = useState<Metric>('FRT');
  const [viewMode, setViewMode] = useState<ViewMode>('DAY_HOUR');

  const { data, isLoading, error } = useLeadResponseHeatmap({ metric, viewMode });

  const chartOption = useMemo(() => {
    if (!data?.cells?.length) return null;

    const { xAxis, yAxis, cells } = data;

    // Rotate x-axis labels when there are many columns (e.g. 24 hours).
    const rotateLabels = xAxis.length > 12;
    // Reserve more bottom padding when labels are angled.
    const PAD_BOTTOM  = rotateLabels ? 56 : 38;

    // Exact total canvas height so each row is exactly CELL_H pixels.
    const chartHeight = Math.max(140, yAxis.length * CELL_H + PAD_TOP + PAD_BOTTOM);

    const seriesData = cells
      .filter((c) => c.sampleSize > 0)
      .map((c) => ({
        value: [c.xIndex, c.yIndex, c.value],
        itemStyle: { color: SEVERITY_COLOR[c.severity] ?? SEVERITY_COLOR.NO_DATA },
        displayValue: c.displayValue,
        sampleSize:   c.sampleSize,
        severity:     c.severity,
      }));

    const emptyData = cells
      .filter((c) => c.sampleSize === 0)
      .map((c) => ({
        value: [c.xIndex, c.yIndex, null],
        itemStyle: { color: SEVERITY_COLOR.NO_DATA },
        displayValue: '—',
        sampleSize:   0,
        severity:     'NO_DATA',
      }));

    return {
      chartHeight,
      option: {
        backgroundColor: 'transparent',
        // visualMap is required by ECharts for heatmap; hidden because we use per-cell itemStyle.
        visualMap: { show: false, min: 0, max: 1 },
        // containLabel: true → ECharts absorbs axis labels inside the declared padding,
        // so cells fill exactly the remaining space without overflow.
        grid: {
          left:         8,
          right:        8,
          top:          PAD_TOP,
          bottom:       PAD_BOTTOM,
          containLabel: true,
        },
        tooltip: {
          trigger: 'item',
          backgroundColor: '#fff',
          borderColor:     '#e2e8f0',
          borderWidth:     1,
          borderRadius:    10,
          textStyle: { color: '#0f172a', fontSize: 11 },
          formatter: (params: { data: { displayValue: string; sampleSize: number; severity: string } }) => {
            const d      = params.data;
            const xi     = Number((params.data as unknown as { value: number[] }).value[0]);
            const yi     = Number((params.data as unknown as { value: number[] }).value[1]);
            const xLabel = xAxis[xi] ?? '';
            const yLabel = yAxis[yi] ?? '';
            return [
              `<b>${yLabel} / ${xLabel}</b>`,
              `Value: <b>${d.displayValue}</b>`,
              `Leads: <b>${d.sampleSize}</b>`,
              `Status: <b>${d.severity}</b>`,
            ].join('<br/>');
          },
        },
        xAxis: {
          type: 'category',
          data: xAxis,
          axisLabel: {
            fontSize: 9,
            color:    '#94a3b8',
            rotate:   rotateLabels ? 45 : 0,
            interval: rotateLabels ? 1 : 0,
          },
          axisLine:  { lineStyle: { color: '#e2e8f0' } },
          splitLine: { show: false },
        },
        yAxis: {
          type: 'category',
          data: yAxis,
          axisLabel: {
            fontSize: 9,
            color:    '#64748b',
            overflow: 'truncate',
            width:    90,
          },
          axisLine:  { show: false },
          splitLine: { show: false },
        },
        series: [
          {
            type: 'heatmap',
            data: [...seriesData, ...emptyData],
            label: {
              show:      xAxis.length <= 12 && yAxis.length <= 10,
              fontSize:  8,
              color:     '#fff',
              formatter: (params: { data: { displayValue: string } }) => params.data.displayValue,
            },
            itemStyle: { borderWidth: 2, borderColor: '#fff', borderRadius: 3 },
          },
        ],
      },
    };
  }, [data]);

  const legend = [
    { key: 'GOOD',    label: 'Good' },
    { key: 'NORMAL',  label: 'Normal' },
    { key: 'WARNING', label: 'Warning' },
    { key: 'CRITICAL',label: 'Critical' },
    { key: 'NO_DATA', label: 'No data' },
  ];

  return (
    <DashboardWidgetCard
      title="Lead Response Heatmap"
      subtitle={
        data
          ? `${data.totalSampleSize.toLocaleString()} leads · overall ${data.overallDisplayValue}`
          : undefined
      }
      headerAction={
        <div className="flex flex-wrap gap-0.5">
          {METRICS.map((m) => (
            <button
              key={m.value}
              onClick={() => setMetric(m.value)}
              className={cn(
                'rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                metric === m.value
                  ? 'bg-indigo-50 text-[#5b5ceb]'
                  : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      }
    >
      {/* View mode selector */}
      <div className="mb-3 flex flex-wrap gap-1">
        {VIEW_MODES.map((v) => (
          <button
            key={v.value}
            onClick={() => setViewMode(v.value)}
            className={cn(
              'rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors',
              viewMode === v.value
                ? 'border-[#5b5ceb] bg-indigo-50 text-[#5b5ceb]'
                : 'border-border text-muted-foreground hover:bg-secondary',
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Chart — height adapts exactly to row count */}
      {isLoading ? (
        <div className="h-[200px] animate-pulse rounded-xl bg-secondary/60" />
      ) : error || !chartOption ? (
        <div className="flex h-[180px] flex-col items-center justify-center gap-2 text-center">
          <AlertCircle className="size-6 text-muted-foreground/40" />
          <p className="text-sm font-medium text-muted-foreground">No response data yet</p>
          <p className="text-xs text-muted-foreground">
            Data appears once leads receive their first contact activity.
          </p>
        </div>
      ) : (
        <ReactECharts
          option={chartOption.option}
          style={{ height: chartOption.chartHeight, width: '100%' }}
          notMerge
          lazyUpdate
          onChartReady={(chart) => chart.resize()}
        />
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3" role="list" aria-label="Heatmap colour legend">
        {legend.map((l) => (
          <span
            key={l.key}
            role="listitem"
            className="flex items-center gap-1 text-[10px] text-muted-foreground"
          >
            <span
              className="inline-block size-2.5 rounded-sm"
              style={{ background: SEVERITY_COLOR[l.key] }}
              aria-hidden="true"
            />
            {l.label}
          </span>
        ))}
      </div>
    </DashboardWidgetCard>
  );
}
