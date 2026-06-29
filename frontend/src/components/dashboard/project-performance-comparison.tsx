'use client';

import { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { cn } from '@/lib/utils';
import { useProjectPerformance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

type ViewMode = 'Revenue' | 'Bookings' | 'Collections' | 'Conversion';
const VIEW_MODES: ViewMode[] = ['Revenue', 'Bookings', 'Collections', 'Conversion'];

function formatCr(paise: number): string {
  if (!paise) return '₹0';
  const crore = paise / 100 / 10_000_000;
  if (crore >= 1) return '₹' + crore.toFixed(1) + ' Cr';
  const lakh = paise / 100 / 100_000;
  if (lakh >= 1) return '₹' + lakh.toFixed(0) + ' L';
  return '₹' + (paise / 100).toFixed(0);
}

export function ProjectPerformanceComparison() {
  const [viewMode, setViewMode] = useState<ViewMode>('Revenue');
  const { data, isLoading } = useProjectPerformance();

  const chartOption = useMemo(() => {
    if (!data?.projects?.length) return null;
    const projects = data.projects.slice(0, 8);
    const names = projects.map((p) => p.projectName || 'Unknown');

    let currentValues: number[];
    let prevValues: number[];
    let lineValues: number[];
    let currentLabel: string;
    let lineLabel: string;

    switch (viewMode) {
      case 'Bookings':
        currentValues = projects.map((p) => p.bookingValuePaise);
        prevValues = projects.map((p) => p.previousBookingValuePaise);
        lineValues = projects.map((p) => Number(p.conversionRate));
        currentLabel = 'Booking Value';
        lineLabel = 'Conversion %';
        break;
      case 'Collections':
        currentValues = projects.map((p) => p.collectionsPaise);
        prevValues = projects.map(() => 0);
        lineValues = projects.map((p) => Number(p.collectionRate));
        currentLabel = 'Collections';
        lineLabel = 'Collection Rate %';
        break;
      case 'Conversion':
        currentValues = projects.map((p) => Number(p.conversionRate) * 1_000_000);
        prevValues = projects.map(() => 0);
        lineValues = projects.map((p) => Number(p.soldPercent));
        currentLabel = 'Conversion Rate (×10k)';
        lineLabel = 'Inventory Sold %';
        break;
      default: // Revenue
        currentValues = projects.map((p) => p.bookingValuePaise + p.collectionsPaise);
        prevValues = projects.map((p) => p.previousBookingValuePaise);
        lineValues = projects.map((p) => Number(p.conversionRate));
        currentLabel = 'Total Revenue';
        lineLabel = 'Conversion %';
    }

    return {
      backgroundColor: 'transparent',
      grid: { left: 60, right: 60, top: 16, bottom: 80, containLabel: false },
      legend: {
        bottom: 0,
        textStyle: { fontSize: 10, color: '#64748b' },
        itemWidth: 10,
        itemHeight: 8,
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#fff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 },
      },
      xAxis: {
        type: 'category',
        data: names,
        axisLabel: {
          fontSize: 9,
          color: '#94a3b8',
          rotate: 30,
          interval: 0,
          overflow: 'truncate',
          width: 70,
        },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
      },
      yAxis: [
        {
          type: 'value',
          name: currentLabel,
          nameTextStyle: { fontSize: 9, color: '#94a3b8' },
          axisLabel: { fontSize: 9, color: '#94a3b8', formatter: (v: number) => viewMode === 'Conversion' ? (v / 1_000_000).toFixed(0) + '%' : formatCr(v) },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLine: { show: false },
        },
        {
          type: 'value',
          name: lineLabel,
          nameTextStyle: { fontSize: 9, color: '#94a3b8' },
          axisLabel: { fontSize: 9, color: '#94a3b8', formatter: (v: number) => v.toFixed(0) + '%' },
          splitLine: { show: false },
          axisLine: { show: false },
          min: 0,
          max: 100,
        },
      ],
      series: [
        {
          name: currentLabel,
          type: 'bar',
          data: currentValues,
          itemStyle: { color: '#5b5ceb', borderRadius: [3, 3, 0, 0] },
          barMaxWidth: 28,
        },
        ...(prevValues.some(Boolean) ? [{
          name: 'Previous period',
          type: 'bar',
          data: prevValues,
          itemStyle: { color: '#c7d2fe', borderRadius: [3, 3, 0, 0] },
          barMaxWidth: 28,
        }] : []),
        {
          name: lineLabel,
          type: 'line',
          yAxisIndex: 1,
          data: lineValues,
          smooth: 0.3,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { color: '#16a34a', width: 2 },
          itemStyle: { color: '#16a34a' },
        },
      ],
    };
  }, [data, viewMode]);

  return (
    <DashboardWidgetCard
      title="Project Performance"
      subtitle={data ? `${data.projects.length} active projects · ${data.period}` : undefined}
      headerAction={
        <div className="flex gap-0.5">
          {VIEW_MODES.map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                viewMode === m ? 'bg-indigo-50 text-[#5b5ceb]' : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              {m}
            </button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <div className="h-[220px] animate-pulse rounded-lg bg-secondary" />
      ) : !chartOption ? (
        <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
          No project data available
        </div>
      ) : (
        <ReactECharts option={chartOption} style={{ height: 220, width: '100%' }} notMerge lazyUpdate />
      )}

      {/* Project list with risk indicators */}
      {data?.projects?.slice(0, 4).map((p) => (
        <div key={p.projectId} className="mt-3 flex items-center justify-between border-t border-border/50 pt-2.5 text-xs first:mt-2 first:border-t-0 first:pt-0">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-foreground">{p.projectName}</p>
            <p className="text-muted-foreground">{[p.city, p.locality].filter(Boolean).join(', ') || '—'}</p>
          </div>
          <div className="ml-3 flex items-center gap-3 shrink-0 text-right">
            <div>
              <p className="font-semibold tabular-nums">{formatCr(p.bookingValuePaise)}</p>
              <p className="text-muted-foreground">bookings</p>
            </div>
            <div className="flex items-center gap-0.5">
              {Number(p.bookingValueTrend) > 0 ? (
                <TrendingUp className="size-3 text-emerald-600" />
              ) : Number(p.bookingValueTrend) < 0 ? (
                <TrendingDown className="size-3 text-red-500" />
              ) : (
                <Minus className="size-3 text-muted-foreground" />
              )}
              <span className={cn('text-[10px] font-medium', Number(p.bookingValueTrend) > 0 ? 'text-emerald-600' : Number(p.bookingValueTrend) < 0 ? 'text-red-500' : 'text-muted-foreground')}>
                {Number(p.bookingValueTrend) > 0 ? '+' : ''}{Number(p.bookingValueTrend).toFixed(1)}%
              </span>
            </div>
            <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-medium', p.riskStatus === 'LOW' ? 'bg-emerald-50 text-emerald-700' : p.riskStatus === 'MEDIUM' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600')}>
              {p.riskStatus}
            </span>
          </div>
        </div>
      ))}
    </DashboardWidgetCard>
  );
}
