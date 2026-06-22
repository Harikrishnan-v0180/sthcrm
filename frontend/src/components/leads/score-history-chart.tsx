'use client';

import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { LeadScoreResponse } from '@/lib/api/types';

interface ScoreHistoryChartProps {
  history: LeadScoreResponse[];
}

export function ScoreHistoryChart({ history }: ScoreHistoryChartProps) {
  const data = useMemo(() => {
    if (!history || history.length === 0) return [];
    return [...history]
      .sort(
        (a, b) =>
          new Date(a.calculatedAt).getTime() - new Date(b.calculatedAt).getTime()
      )
      .map((h) => ({
        date: new Date(h.calculatedAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        score: h.score,
        tier: h.tier,
      }));
  }, [history]);

  if (data.length <= 1) {
    return (
      <p className="py-4 text-center text-xs text-slate-400">
        Score history will appear after more interactions.
      </p>
    );
  }

  return (
    <div className="h-36 w-full">
      <ResponsiveContainer minHeight={1} width="99%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#dc2626" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid #e5e7eb',
            }}
            formatter={(value) => [`${value}`, 'Score']}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="#dc2626"
            strokeWidth={2}
            fill="url(#scoreGradient)"
            dot={{ r: 3, fill: '#dc2626' }}
            activeDot={{ r: 5, fill: '#dc2626' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
