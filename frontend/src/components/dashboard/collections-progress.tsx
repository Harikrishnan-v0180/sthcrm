'use client';

import ReactECharts from 'echarts-for-react';
import type { CollectionsProgressResponse } from '@/lib/api/types';
import { DashboardWidgetCard } from './dashboard-widget-card';
import { formatCompactIndianCurrency } from '@/lib/dashboard/dashboard-formatters';
import { cn } from '@/lib/utils';

interface Props {
  data: CollectionsProgressResponse;
}

export function CollectionsProgress({ data }: Props) {
  const pct     = Number(data.collectionPercent);
  // Cap gauge fill at 100%; show real percentage in label
  const gaugePct     = Math.min(pct, 100);
  const isExceeded   = pct > 100;
  const excessAmount = isExceeded
    ? data.collectedAmountPaise - data.targetAmountPaise
    : null;

  const gaugeColor =
    pct >= 100 ? '#16a34a'   // exceeded / complete — green
    : pct >= 80 ? '#5b5ceb'  // on track — indigo
    : pct >= 50 ? '#f59e0b'  // below target — amber
    : '#ef4444';              // at risk — red

  const option = {
    series: [
      {
        type: 'gauge',
        startAngle: 200,
        endAngle: -20,
        min: 0,
        max: 100,
        radius: '100%',
        pointer: { show: false },
        progress: {
          show: true,
          overlap: false,
          roundCap: true,
          clip: false,
          itemStyle: { color: gaugeColor },
        },
        axisLine: {
          lineStyle: { width: 14, color: [[1, '#e5e7eb']] },
        },
        splitLine: { show: false },
        axisTick:  { show: false },
        axisLabel: { show: false },
        detail: {
          valueAnimation: true,
          formatter: () => `${pct.toFixed(0)}%`,
          color: '#111',
          fontSize: 18,
          fontWeight: 700,
          offsetCenter: [0, '0%'],
        },
        data: [{ value: gaugePct, name: 'Collected' }],
      },
    ],
  };

  return (
    <DashboardWidgetCard title="Collections Progress" subtitle={data.period}>
      <div className="flex items-center gap-4">
        {/* Gauge */}
        <div className="w-[120px] h-[108px] shrink-0">
          <ReactECharts option={option} style={{ height: '100%', width: '100%' }} notMerge />
        </div>

        {/* Stats */}
        <div className="flex flex-col gap-1.5 text-xs min-w-0 flex-1">
          {isExceeded && excessAmount != null && (
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
              Target exceeded ✓
            </span>
          )}

          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Target</span>
            <span className="font-semibold tabular-nums">
              {formatCompactIndianCurrency(data.targetAmountPaise)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Collected</span>
            <span className={cn('font-semibold tabular-nums', isExceeded ? 'text-emerald-600' : 'text-foreground')}>
              {formatCompactIndianCurrency(data.collectedAmountPaise)}
            </span>
          </div>
          {isExceeded && excessAmount != null ? (
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Over target</span>
              <span className="font-semibold tabular-nums text-emerald-600">
                +{formatCompactIndianCurrency(excessAmount)}
              </span>
            </div>
          ) : (
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Overdue</span>
              <span className="font-semibold tabular-nums text-red-600">
                {formatCompactIndianCurrency(data.overdueAmountPaise)}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Remaining</span>
            <span className="font-semibold tabular-nums">
              {formatCompactIndianCurrency(Math.max(0, data.remainingAmountPaise))}
            </span>
          </div>
        </div>
      </div>
    </DashboardWidgetCard>
  );
}
