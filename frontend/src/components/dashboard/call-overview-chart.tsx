'use client';

import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

interface CallOverviewChartProps {
  total: number;
  connected: number;
  connectRate: number;
}

export function CallOverviewChart({ total, connected, connectRate }: CallOverviewChartProps) {
  const notConnected = total - connected;
  const data = [
    { name: 'Connected', value: connected },
    { name: 'Not Connected', value: notConnected },
  ];

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <p className="text-sm text-neutral-500">No calls in last 7 days</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: 180, height: 180 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={2}
              startAngle={90}
              endAngle={-270}
            >
              <Cell fill="#16a34a" />
              <Cell fill="#e5e5e5" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold text-neutral-900">
            {connectRate.toFixed(0)}%
          </span>
          <span className="text-[10px] text-neutral-500">Connect Rate</span>
        </div>
      </div>
      <div className="mt-3 flex gap-6 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-green-600" />
          <span className="text-neutral-600">Connected: <span className="font-semibold text-neutral-900">{connected}</span></span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-neutral-300" />
          <span className="text-neutral-600">Total: <span className="font-semibold text-neutral-900">{total}</span></span>
        </div>
      </div>
    </div>
  );
}
