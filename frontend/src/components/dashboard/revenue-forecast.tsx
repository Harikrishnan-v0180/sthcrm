'use client';

import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { Target, AlertCircle } from 'lucide-react';
import { useRevenueSeries } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

function formatCr(paise: number): string {
  if (!paise) return '₹0';
  const crore = paise / 100 / 10_000_000;
  if (crore >= 1) return '₹' + crore.toFixed(1) + ' Cr';
  const lakh = paise / 100 / 100_000;
  if (lakh >= 1) return '₹' + lakh.toFixed(0) + ' L';
  return '₹' + (paise / 100).toFixed(0);
}

export function RevenueForecast() {
  const { data, isLoading, error } = useRevenueSeries('Bookings', '3M');

  const forecastData = useMemo(() => data?.forecastSeries ?? [], [data]);
  const hasForecast = forecastData.length > 0;

  const { expectedValue, bestCase, riskCase, targetValue } = useMemo(() => {
    if (!forecastData.length) return { expectedValue: 0, bestCase: 0, riskCase: 0, targetValue: 0 };
    const last = forecastData[forecastData.length - 1];
    return {
      expectedValue: last.forecast ?? 0,
      bestCase: last.bestCase ?? 0,
      riskCase: last.riskCase ?? 0,
      targetValue: last.target ?? 0,
    };
  }, [forecastData]);

  const chartOption = useMemo(() => {
    if (!hasForecast) return null;
    const trendPoints = (data?.trendSeries ?? []).slice(-30);
    const allDates = [
      ...trendPoints.map((p) => p.date),
      ...forecastData.map((p) => p.date),
    ];
    const actualValues = [
      ...trendPoints.map((p) => p.value),
      ...forecastData.map(() => null as unknown as number),
    ];
    const forecastLine = [
      ...trendPoints.map(() => null as unknown as number),
      ...forecastData.map((p) => p.forecast),
    ];
    const bandHigh = [
      ...trendPoints.map(() => null as unknown as number),
      ...forecastData.map((p) => p.confidenceHigh),
    ];
    const bandLow = [
      ...trendPoints.map(() => null as unknown as number),
      ...forecastData.map((p) => p.confidenceLow),
    ];
    const targetLine = [
      ...trendPoints.map((p) => p.target),
      ...forecastData.map((p) => p.target),
    ];

    return {
      backgroundColor: 'transparent',
      grid: { left: 60, right: 16, top: 12, bottom: 32, containLabel: false },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#fff',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#0f172a', fontSize: 11 },
        axisPointer: { type: 'cross', crossStyle: { color: '#94a3b8' } },
      },
      xAxis: {
        type: 'category',
        data: allDates,
        axisLabel: { fontSize: 9, color: '#94a3b8', interval: 'auto' },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 9, color: '#94a3b8', formatter: (v: number) => formatCr(v) },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLine: { show: false },
      },
      series: [
        {
          name: 'Actual',
          type: 'line',
          data: actualValues,
          smooth: 0.3,
          symbol: 'none',
          lineStyle: { color: '#5b5ceb', width: 2.5 },
          itemStyle: { color: '#5b5ceb' },
          areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(91,92,235,0.12)' }, { offset: 1, color: 'rgba(91,92,235,0.01)' }] } },
          connectNulls: false,
          z: 4,
        },
        {
          name: 'Forecast',
          type: 'line',
          data: forecastLine,
          smooth: 0.3,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#5b5ceb', width: 2, type: 'dashed' },
          itemStyle: { color: '#5b5ceb' },
          connectNulls: false,
          z: 3,
        },
        {
          name: 'Confidence band high',
          type: 'line',
          data: bandHigh,
          smooth: 0.3,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(91,92,235,0.08)', origin: 'auto' },
          stack: 'confidence',
          connectNulls: false,
          z: 1,
        },
        {
          name: 'Confidence band',
          type: 'line',
          data: bandLow,
          smooth: 0.3,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(255,255,255,0.9)' },
          stack: 'confidence',
          connectNulls: false,
          z: 2,
        },
        ...(targetLine.some(Boolean) ? [{
          name: 'Target',
          type: 'line',
          data: targetLine,
          smooth: false,
          symbol: 'none',
          lineStyle: { color: '#16a34a', width: 1.5, type: 'dotted' },
          itemStyle: { color: '#16a34a' },
          z: 2,
        }] : []),
      ],
    };
  }, [data, forecastData, hasForecast]);

  return (
    <DashboardWidgetCard
      title="Revenue Forecast"
      subtitle="3-month projection"
    >
      {isLoading ? (
        <div className="h-[200px] animate-pulse rounded-lg bg-secondary" />
      ) : error || !hasForecast ? (
        <div className="flex h-[200px] flex-col items-center justify-center gap-2 text-center">
          <AlertCircle className="size-6 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            Insufficient historical data to generate a reliable forecast.
          </p>
          <p className="text-xs text-muted-foreground">
            Add booking records to enable forecasting.
          </p>
        </div>
      ) : (
        <>
          {chartOption && (
            <ReactECharts option={chartOption} style={{ height: 200, width: '100%' }} notMerge lazyUpdate />
          )}

          {/* Summary values */}
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/50 pt-3">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Expected</p>
              <p className="text-sm font-bold tabular-nums text-[#5b5ceb]">{formatCr(expectedValue)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Best case</p>
              <p className="text-sm font-bold tabular-nums text-emerald-600">{formatCr(bestCase)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Risk case</p>
              <p className="text-sm font-bold tabular-nums text-amber-600">{formatCr(riskCase)}</p>
            </div>
          </div>
          {targetValue > 0 && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2">
              <Target className="size-3.5 text-emerald-600 shrink-0" />
              <span className="text-xs text-emerald-700">Target: <b>{formatCr(targetValue)}</b></span>
            </div>
          )}
        </>
      )}
    </DashboardWidgetCard>
  );
}
