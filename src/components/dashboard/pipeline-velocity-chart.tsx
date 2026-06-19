'use client';

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StageVelocity } from '@/lib/api/types';

interface Props {
  data: StageVelocity[];
}

/**
 * Dual-axis chart: bars = average days a lead spends in each stage,
 * line = conversion rate from this stage to the next. Helps managers
 * spot the slowest stage AND the leakiest one in one view.
 */
export function PipelineVelocityChart({ data }: Props) {
  if (!data || data.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500">No velocity data yet</p>
    );
  }

  const rows = data.map((s) => ({
    name: s.displayName,
    days: s.avgTimeSeconds != null ? Number((s.avgTimeSeconds / 86400).toFixed(1)) : 0,
    conversion: Number(s.conversionToNextPct),
    leads: s.leadCount,
  }));

  return (
    <ResponsiveContainer minHeight={1} width="99%" height={320}>
      <ComposedChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#f1f1f1" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#d6d3d1" />
        <YAxis
          yAxisId="left"
          tick={{ fontSize: 11 }}
          stroke="#d6d3d1"
          label={{ value: 'Avg days', angle: -90, position: 'insideLeft', fontSize: 11 }}
        />
        <YAxis
          yAxisId="right"
          orientation="right"
          tick={{ fontSize: 11 }}
          stroke="#d6d3d1"
          domain={[0, 100]}
          label={{ value: 'Conv %', angle: 90, position: 'insideRight', fontSize: 11 }}
        />
        <Tooltip
          contentStyle={{ fontSize: 12 }}
          formatter={(value, name) => {
            const num = typeof value === 'number' ? value : Number(value ?? 0);
            if (name === 'Conversion %') return [`${num.toFixed(1)}%`, 'Conversion'];
            if (name === 'Avg days') return [`${num} days`, 'Avg time'];
            return [String(value), String(name)];
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar yAxisId="left" dataKey="days" name="Avg days" fill="#dc2626" radius={[4, 4, 0, 0]} />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="conversion"
          name="Conversion %"
          stroke="#0891b2"
          strokeWidth={2}
          dot={{ r: 4 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
