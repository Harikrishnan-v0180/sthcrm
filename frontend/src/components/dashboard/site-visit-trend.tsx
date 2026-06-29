'use client';

import { useState } from 'react';
import {
  Line, LineChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSiteVisitTrend } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

type Period = '7D' | '1M' | '3M';

interface SeriesConfig {
  key: string;
  name: string;
  color: string;
  dashed?: boolean;
}

const SERIES_CONFIG: SeriesConfig[] = [
  { key: 'scheduled',          name: 'Scheduled',   color: '#5b5ceb' },
  { key: 'completed',          name: 'Completed',   color: '#16a34a' },
  { key: 'noShow',             name: 'No-show',     color: '#ef4444', dashed: true },
  { key: 'rescheduled',        name: 'Rescheduled', color: '#f59e0b', dashed: true },
  { key: 'convertedToBooking', name: 'Converted',   color: '#8b5cf6' },
];

export function SiteVisitTrend() {
  const [period, setPeriod] = useState<Period>('1M');
  const { data, isLoading } = useSiteVisitTrend(period);

  const hasData = data && data.series.length > 0 && data.totalScheduled > 0;

  return (
    <DashboardWidgetCard
      title="Site Visit Trend"
      subtitle={
        data && hasData
          ? `${data.totalScheduled} scheduled · ${Number(data.completionRate).toFixed(0)}% completed`
          : undefined
      }
      headerAction={
        <div className="flex gap-1">
          {(['7D', '1M', '3M'] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                'rounded-md px-2 py-0.5 text-xs font-medium transition-colors',
                period === p
                  ? 'bg-indigo-50 text-[#5b5ceb]'
                  : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              {p}
            </button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <div className="h-[240px] animate-pulse rounded-xl bg-secondary/60" />
      ) : !hasData ? (
        <div className="flex h-[240px] flex-col items-center justify-center gap-2 text-center">
          <div className="rounded-full bg-slate-50 p-3">
            <MapPin className="size-5 text-muted-foreground/50" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            No site visits were recorded for the selected period.
          </p>
          <p className="text-xs text-muted-foreground">
            Schedule a visit or try a different date range.
          </p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <LineChart
            data={data.series}
            margin={{ top: 8, right: 8, bottom: 0, left: -8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
              interval="preserveStartEnd"
              tickFormatter={(v) => String(v).slice(5)}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                fontSize: 12,
                color: '#0f172a',
              }}
              labelFormatter={(v) => String(v)}
              formatter={(v, name) => [v, name]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, color: '#64748b', paddingTop: 8 }}
              iconType="circle"
              iconSize={8}
            />
            {SERIES_CONFIG.map(({ key, name, color, dashed }) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={name}
                stroke={color}
                strokeWidth={2}
                strokeDasharray={dashed ? '4 2' : undefined}
                dot={false}
                activeDot={{ r: 3 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )}
    </DashboardWidgetCard>
  );
}
