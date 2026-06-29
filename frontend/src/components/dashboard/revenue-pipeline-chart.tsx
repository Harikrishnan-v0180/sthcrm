'use client';

import { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { cn } from '@/lib/utils';
import { useRevenueSeries } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

type ChartMode = 'trend' | 'candlestick' | 'forecast';
type Period = '1D' | '7D' | '1M' | '3M' | '6M' | 'YTD' | '1Y';

const PERIODS: Period[] = ['7D', '1M', '3M', '6M', 'YTD', '1Y'];
const MODES: { value: ChartMode; label: string }[] = [
  { value: 'trend',       label: 'Trend' },
  { value: 'candlestick', label: 'OHLC' },
  { value: 'forecast',    label: 'Forecast' },
];

const PRIMARY = '#5b5ceb';
const PREV_COLOR = '#c7d2fe';
const FORECAST_COLOR = '#a78bfa';
const UP_COLOR = '#16a34a';
const DOWN_COLOR = '#dc2626';

export function RevenuePipelineChart() {
  const [mode, setMode] = useState<ChartMode>('trend');
  const [period, setPeriod] = useState<Period>('1M');

  const { data, isLoading } = useRevenueSeries('Bookings', period);

  const option = useMemo(() => {
    if (!data) return {};

    if (mode === 'trend') {
      const dates = data.trendSeries.map((p) => p.date);
      const current = data.trendSeries.map((p) => p.value);
      const previous = data.trendSeries.map((p) => p.previousValue ?? 0);

      return {
        grid: { top: 20, right: 10, bottom: 30, left: 40 },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        xAxis: { type: 'category', data: dates, axisLabel: { fontSize: 10 } },
        yAxis: { type: 'value', axisLabel: { fontSize: 10 } },
        series: [
          {
            name: 'Current',
            type: 'line',
            data: current,
            smooth: true,
            lineStyle: { color: PRIMARY, width: 2.5 },
            itemStyle: { color: PRIMARY },
            areaStyle: { color: `${PRIMARY}18` },
            symbol: 'none',
          },
          {
            name: 'Previous',
            type: 'line',
            data: previous,
            smooth: true,
            lineStyle: { color: PREV_COLOR, width: 1.5, type: 'dashed' },
            itemStyle: { color: PREV_COLOR },
            symbol: 'none',
          },
        ],
      };
    }

    if (mode === 'candlestick') {
      const ohlc = data.ohlcSeries;
      return {
        grid: { top: 20, right: 10, bottom: 30, left: 40 },
        tooltip: {
          trigger: 'axis',
          formatter: (params: unknown[]) => {
            const p = (params as { name: string; data: number[] }[])[0];
            if (!p) return '';
            return `${p.name}<br/>O:${p.data[1]} H:${p.data[2]} L:${p.data[3]} C:${p.data[4]}`;
          },
        },
        xAxis: { type: 'category', data: ohlc.map((p) => p.date), axisLabel: { fontSize: 10 } },
        yAxis: { scale: true, axisLabel: { fontSize: 10 } },
        series: [
          {
            type: 'candlestick',
            data: ohlc.map((p) => [p.open, p.close, p.low, p.high]),
            itemStyle: {
              color: UP_COLOR,
              color0: DOWN_COLOR,
              borderColor: UP_COLOR,
              borderColor0: DOWN_COLOR,
            },
          },
        ],
      };
    }

    // forecast
    const pts = data.forecastSeries;
    const dates = pts.map((p) => p.date);
    return {
      grid: { top: 20, right: 10, bottom: 30, left: 40 },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: dates, axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { fontSize: 10 } },
      series: [
        {
          name: 'Actual',
          type: 'line',
          data: pts.map((p) => p.actual ?? null),
          smooth: true,
          lineStyle: { color: PRIMARY, width: 2.5 },
          itemStyle: { color: PRIMARY },
          symbol: 'none',
          connectNulls: false,
        },
        {
          name: 'Forecast',
          type: 'line',
          data: pts.map((p) => p.forecast ?? null),
          smooth: true,
          lineStyle: { color: FORECAST_COLOR, width: 2, type: 'dashed' },
          itemStyle: { color: FORECAST_COLOR },
          symbol: 'none',
          connectNulls: false,
        },
        {
          name: 'Best Case',
          type: 'line',
          data: pts.map((p) => p.bestCase ?? null),
          smooth: true,
          lineStyle: { color: '#86efac', width: 1, type: 'dotted' },
          itemStyle: { color: '#86efac' },
          symbol: 'none',
          connectNulls: false,
        },
        {
          name: 'Risk Case',
          type: 'line',
          data: pts.map((p) => p.riskCase ?? null),
          smooth: true,
          lineStyle: { color: '#fca5a5', width: 1, type: 'dotted' },
          itemStyle: { color: '#fca5a5' },
          symbol: 'none',
          connectNulls: false,
        },
      ],
    };
  }, [data, mode]);

  const changeDir = data?.changePercent != null && data.changePercent >= 0 ? 'up' : 'down';

  return (
    <DashboardWidgetCard
      title="Pipeline & Revenue Intelligence"
      subtitle={data ? `${data.currentTotal} bookings · ${changeDir === 'up' ? '+' : ''}${Number(data.changePercent).toFixed(1)}% vs prev` : 'Loading…'}
      headerAction={
        <div className="flex gap-1">
          {MODES.map((m) => (
            <button
              key={m.value}
              onClick={() => setMode(m.value)}
              className={cn(
                'rounded-md px-2 py-1 text-xs font-medium transition-colors',
                mode === m.value
                  ? 'bg-[#5b5ceb] text-white'
                  : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="mb-3 flex gap-1 flex-wrap">
        {PERIODS.map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={cn(
              'rounded px-2 py-0.5 text-xs font-medium transition-colors',
              period === p
                ? 'bg-indigo-50 text-[#5b5ceb]'
                : 'text-muted-foreground hover:bg-secondary',
            )}
          >
            {p}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="h-56 animate-pulse rounded-lg bg-secondary" />
      ) : (
        <ReactECharts option={option} style={{ height: 224 }} notMerge />
      )}
    </DashboardWidgetCard>
  );
}
