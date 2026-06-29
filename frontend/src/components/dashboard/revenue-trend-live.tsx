'use client';

import { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRevenueSeries } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

type Metric = 'Bookings' | 'Collections' | 'Pipeline';
type Period = '7D' | '1M' | '3M' | '6M' | 'YTD' | '1Y';

const METRICS: Metric[] = ['Bookings', 'Collections', 'Pipeline'];
const PERIODS: Period[] = ['7D', '1M', '3M', '6M', 'YTD', '1Y'];

function formatCr(paise: number): string {
  if (!paise || paise === 0) return '₹0';
  const crore = paise / 100 / 10_000_000;
  if (crore >= 1) return '₹' + crore.toFixed(1) + ' Cr';
  const lakh = paise / 100 / 100_000;
  if (lakh >= 1) return '₹' + lakh.toFixed(0) + ' L';
  return '₹' + (paise / 100).toFixed(0);
}

export function RevenueTrendLive() {
  const [metric, setMetric] = useState<Metric>('Bookings');
  const [period, setPeriod] = useState<Period>('1M');
  const { data, isLoading, error } = useRevenueSeries(metric, period);

  const chartOption = useMemo(() => {
    if (!data?.trendSeries?.length) return null;
    const dates = data.trendSeries.map((p) => p.date);
    const values = data.trendSeries.map((p) => p.value);
    const prevValues = data.trendSeries.map((p) => p.previousValue);
    const mavg = data.trendSeries.map((p) => p.movingAvg);
    const target = data.trendSeries.map((p) => p.target);

    return {
      backgroundColor: 'transparent',
      grid: { left: 56, right: 16, top: 16, bottom: 36, containLabel: false },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', crossStyle: { color: '#94a3b8' } },
        backgroundColor: '#fff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 12 },
        formatter: (params: { axisValue: string; value: number; seriesName: string; color: string }[]) => {
          if (!params?.length) return '';
          let html = '<div style="font-weight:600;margin-bottom:4px">' + params[0].axisValue + '</div>';
          params.forEach((s) => {
            if (s.value == null) return;
            html += '<div style="display:flex;gap:8px;align-items:center"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + s.color + '"></span>' + s.seriesName + ': <b>' + formatCr(s.value) + '</b></div>';
          });
          return html;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { fontSize: 10, color: '#94a3b8', interval: 'auto' },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          fontSize: 10,
          color: '#94a3b8',
          formatter: (v: number) => formatCr(v),
        },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLine: { show: false },
      },
      series: [
        {
          name: metric,
          type: 'line',
          data: values,
          smooth: 0.4,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#5b5ceb', width: 2.5 },
          itemStyle: { color: '#5b5ceb' },
          areaStyle: {
            color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(91,92,235,0.15)' }, { offset: 1, color: 'rgba(91,92,235,0.01)' }] },
          },
          z: 3,
        },
        ...(prevValues.some(Boolean) ? [{
          name: 'Previous period',
          type: 'line',
          data: prevValues,
          smooth: 0.4,
          symbol: 'none',
          lineStyle: { color: '#cbd5e1', width: 1.5, type: 'dashed' },
          itemStyle: { color: '#cbd5e1' },
          z: 2,
        }] : []),
        ...(mavg.some(Boolean) ? [{
          name: 'Moving avg',
          type: 'line',
          data: mavg,
          smooth: 0.6,
          symbol: 'none',
          lineStyle: { color: '#a78bfa', width: 1.5 },
          itemStyle: { color: '#a78bfa' },
          z: 1,
        }] : []),
        ...(target.some(Boolean) ? [{
          name: 'Target',
          type: 'line',
          data: target,
          smooth: false,
          symbol: 'none',
          lineStyle: { color: '#16a34a', width: 1, type: 'dotted' },
          itemStyle: { color: '#16a34a' },
          z: 1,
        }] : []),
      ],
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
      ],
    };
  }, [data, metric]);

  const changePercent = data?.changePercent ?? 0;
  const isUp = changePercent > 0;
  const isDown = changePercent < 0;

  return (
    <DashboardWidgetCard
      title="Revenue Trend — Live"
      subtitle={data ? `${formatCr(data.currentTotal)} · ${isUp ? '+' : ''}${Number(changePercent).toFixed(1)}% vs prev` : undefined}
      headerAction={
        <div className="flex items-center gap-2">
          <div className="flex gap-0.5">
            {METRICS.map((m) => (
              <button
                key={m}
                onClick={() => setMetric(m)}
                className={cn(
                  'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                  metric === m ? 'bg-indigo-50 text-[#5b5ceb]' : 'text-muted-foreground hover:bg-secondary',
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="h-4 w-px bg-border" />
          <div className="flex gap-0.5">
            {PERIODS.map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={cn(
                  'rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                  period === p ? 'bg-indigo-50 text-[#5b5ceb]' : 'text-muted-foreground hover:bg-secondary',
                )}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-semibold text-emerald-700">Live</span>
          </div>
        </div>
      }
    >
      {/* Summary strip */}
      {data && (
        <div className="mb-4 flex items-center gap-6">
          <div>
            <p className="text-2xl font-bold tabular-nums text-foreground">{formatCr(data.currentTotal)}</p>
            <p className="text-xs text-muted-foreground">Current period</p>
          </div>
          <div className="h-10 w-px bg-border" />
          <div>
            <p className="text-sm font-medium tabular-nums text-muted-foreground">{formatCr(data.previousTotal)}</p>
            <p className="text-xs text-muted-foreground">Previous period</p>
          </div>
          <div className="h-10 w-px bg-border" />
          <div className="flex items-center gap-1.5">
            {isUp ? (
              <TrendingUp className="size-4 text-emerald-600" />
            ) : isDown ? (
              <TrendingDown className="size-4 text-red-500" />
            ) : (
              <Minus className="size-4 text-muted-foreground" />
            )}
            <span className={cn('text-sm font-semibold tabular-nums', isUp ? 'text-emerald-600' : isDown ? 'text-red-500' : 'text-muted-foreground')}>
              {isUp ? '+' : ''}{Number(changePercent).toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      {/* Chart */}
      {isLoading ? (
        <div className="h-[340px] animate-pulse rounded-xl bg-secondary/60" />
      ) : error ? (
        <div className="flex h-[340px] flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm font-medium text-muted-foreground">Unable to load revenue data.</p>
          <p className="text-xs text-muted-foreground">Please retry or change the selected period.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
          >
            Retry
          </button>
        </div>
      ) : !chartOption ? (
        <div className="flex h-[340px] flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm font-medium text-muted-foreground">No revenue data available for this period.</p>
          <p className="text-xs text-muted-foreground">Try selecting a different date range or metric.</p>
        </div>
      ) : (
        <ReactECharts
          option={chartOption}
          style={{ height: 340, width: '100%' }}
          notMerge
          lazyUpdate
        />
      )}

      {data && (
        <p className="mt-2 text-right text-[10px] text-muted-foreground">
          Updated {new Date(data.computedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
    </DashboardWidgetCard>
  );
}
