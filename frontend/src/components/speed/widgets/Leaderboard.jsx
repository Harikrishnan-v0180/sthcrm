'use client';
import { TrendingUp, TrendingDown } from 'lucide-react';

const RANK_STYLES = [
  'bg-gradient-to-br from-amber-400 to-orange-500 text-black',
  'bg-gradient-to-br from-slate-300 to-slate-400 text-black',
  'bg-gradient-to-br from-orange-600 to-amber-700 text-white',
];

export default function Leaderboard({ metric, title, rawData, data }) {
  // data prop from AI plan spec: {rows: [{rank, name, metric, value, trend}]}
  const items = data?.rows?.length
    ? data.rows
    : rawData?.leaderboard?.length
      ? rawData.leaderboard.map((l, i) => ({
          rank: i + 1,
          name: l.name,
          metric: `${((l.achieved || 0) / 10000000).toFixed(1)}Cr / ${((l.target || 0) / 10000000).toFixed(1)}Cr`,
          value: l.pct || l.score || 0,
          trend: (l.pct || 0) >= 80 ? 'up' : 'neutral',
        }))
      : [
          { rank: 1, name: 'Ravi Kumar', metric: '5 bookings · ₹3.5Cr', value: 95, trend: 'up' },
          { rank: 2, name: 'Priya Sharma', metric: '3 bookings · ₹2.1Cr', value: 88, trend: 'up' },
          {
            rank: 3,
            name: 'Venkat Rao',
            metric: '2 bookings · ₹1.4Cr',
            value: 72,
            trend: 'neutral',
          },
        ];

  return (
    <div className="card-premium h-full">
      <h4 className="section-title mb-5 text-[var(--foreground-secondary)]">
        {title || 'Sales Leaderboard'}
      </h4>
      <div className="flex flex-col gap-2.5">
        {items.map((l, i) => {
          const rankStyle = RANK_STYLES[i] ?? 'bg-white/10 text-white/60';
          const isUp = l.trend === 'up';
          const isDown = l.trend === 'down';
          return (
            <div
              key={i}
              className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.03] p-3 transition-colors duration-150 hover:bg-white/[0.06]"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-lg ${rankStyle}`}
                >
                  {l.rank}
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--foreground-primary)]">{l.name}</p>
                  <p className="text-[11px] text-[var(--foreground-muted)]">{l.metric}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-indigo-400">{l.value}%</span>
                {isUp && <TrendingUp size={14} className="text-emerald-400" />}
                {isDown && <TrendingDown size={14} className="text-red-400" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
