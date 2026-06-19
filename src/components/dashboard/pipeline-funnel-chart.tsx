'use client';

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { FunnelStage } from '@/lib/api/types';

interface PipelineFunnelChartProps {
  data: FunnelStage[];
}

// Fallback mapping for semantic color names from older DB seeds
const SEMANTIC_TO_HEX: Record<string, string> = {
  info: '#3b82f6',
  neutral: '#a3a3a3',
  yellow: '#8b5cf6',  // remap yellow -> violet (no gold/yellow in UI)
  red: '#dc2626',
  success: '#16a34a',
};

function resolveColor(color: string | undefined): string {
  if (!color) return '#dc2626';
  if (color.startsWith('#')) return color;
  return SEMANTIC_TO_HEX[color] ?? '#dc2626';
}

export function PipelineFunnelChart({ data }: PipelineFunnelChartProps) {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">No pipeline data available</p>;
  }

  return (
    <ResponsiveContainer minHeight={1} width="99%" height={300}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
        <XAxis type="number" tick={{ fontSize: 12 }} stroke="#d6d3d1" />
        <YAxis
          type="category"
          dataKey="displayName"
          tick={{ fontSize: 12 }}
          width={120}
          stroke="#d6d3d1"
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #e7e5e4',
            borderRadius: '8px',
            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
          }}
          formatter={(value) => [String(value), 'Leads']}
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
          {data.map((entry, index) => (
            <Cell key={index} fill={resolveColor(entry.color)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
