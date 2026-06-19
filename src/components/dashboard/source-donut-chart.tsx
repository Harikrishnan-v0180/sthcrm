'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { SourceMix } from '@/lib/api/types';

// Brand palette only: red anchor → yellow accent → neutral / blue / green
// supporting tones. No purples / oranges (out of design system).
const COLORS = ['#dc2626', '#f59e0b', '#0891b2', '#16a34a', '#737373', '#0284c7', '#a3a3a3'];

interface SourceDonutChartProps {
  data: SourceMix[];
}

export function SourceDonutChart({ data }: SourceDonutChartProps) {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">No source data available</p>;
  }

  return (
    <ResponsiveContainer minHeight={1} width="99%" height={300}>
      <PieChart>
        <Pie
          data={data}
          dataKey="count"
          nameKey="source"
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
        >
          {data.map((_, index) => (
            <Cell key={index} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #e7e5e4',
            borderRadius: '8px',
            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
          }}
          formatter={(value, name) => [`${value} leads`, String(name)]}
        />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          iconSize={8}
          formatter={(value) => <span className="text-xs text-slate-600">{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
