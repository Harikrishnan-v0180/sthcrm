'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { BookingConversionResponse } from '@/lib/api/types';
import { DashboardWidgetCard } from './dashboard-widget-card';

const COLORS = ['#16a34a', '#5b5ceb', '#a78bfa', '#dc2626'];

interface Props {
  data: BookingConversionResponse;
}

export function BookingConversion({ data }: Props) {
  const chartData = [
    { name: 'Booked',      value: data.converted },
    { name: 'Negotiation', value: data.inNegotiation },
    { name: 'Qualified',   value: data.qualified },
    { name: 'Lost',        value: data.lost },
  ].filter((d) => d.value > 0);

  return (
    <DashboardWidgetCard title="Booking Conversion" subtitle={data.period}>
      <div className="flex items-center gap-4">
        <ResponsiveContainer width={120} height={120}>
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={38} outerRadius={55} dataKey="value" strokeWidth={1}>
              {chartData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => [v, '']} />
          </PieChart>
        </ResponsiveContainer>

        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
          <p className="text-2xl font-bold tabular-nums text-foreground">
            {Number(data.conversionRate).toFixed(1)}%
          </p>
          <p className="text-xs text-muted-foreground">Conversion rate</p>
          <div className="mt-1 space-y-1">
            {chartData.map((d, i) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full inline-block" style={{ background: COLORS[i] }} />
                  <span className="text-muted-foreground">{d.name}</span>
                </span>
                <span className="font-medium tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardWidgetCard>
  );
}
