'use client';

import { Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { LeaderboardRankingResponse, LeaderboardMetric } from '@/lib/api/types';

const TIER_COLORS: Record<string, string> = {
  bronze: 'bg-orange-100 text-orange-700',
  silver: 'bg-neutral-100 text-neutral-700',
  gold: 'bg-yellow-100 text-yellow-700',
  diamond: 'bg-cyan-100 text-cyan-700',
};

const PODIUM_COLORS = ['border-yellow-400 bg-yellow-50', 'border-neutral-400 bg-neutral-50', 'border-orange-400 bg-orange-50'];
const PODIUM_ICONS = ['🥇', '🥈', '🥉'];

interface LeaderboardTableProps {
  entries: LeaderboardRankingResponse[];
  metric: LeaderboardMetric;
}

function formatScore(score: number, metric: LeaderboardMetric): string {
  if (metric === 'conversion_rate') return `${score.toFixed(1)}%`;
  return String(Math.round(score));
}

function TrendArrow({ current, previous }: { current: number; previous: number | null }) {
  if (previous === null) return <span className="text-neutral-400">—</span>;
  if (current < previous) return <span className="text-green-600">▲ {previous - current}</span>;
  if (current > previous) return <span className="text-red-600">▼ {current - previous}</span>;
  return <span className="text-neutral-400">—</span>;
}

export function LeaderboardTable({ entries, metric }: LeaderboardTableProps) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-neutral-500">
        <Trophy className="size-10 text-neutral-300" />
        <p className="text-sm">No leaderboard data yet</p>
      </div>
    );
  }

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="space-y-6">
      {/* Podium — top 3 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {top3.map((entry, i) => (
          <div
            key={entry.userId}
            className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 ${PODIUM_COLORS[i]}`}
          >
            <span className="text-2xl">{PODIUM_ICONS[i]}</span>
            <span className="text-sm font-semibold text-neutral-900">{entry.userName}</span>
            <span className="text-2xl font-bold text-neutral-900">
              {formatScore(entry.score, metric)}
            </span>
            <TrendArrow current={entry.rank} previous={entry.previousRank} />
            {entry.achievementTier && (
              <Badge className={TIER_COLORS[entry.achievementTier]}>
                {entry.achievementTier.charAt(0).toUpperCase() + entry.achievementTier.slice(1)}
              </Badge>
            )}
          </div>
        ))}
      </div>

      {/* Full table */}
      {rest.length > 0 && (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50">
                <TableHead className="w-16 text-xs font-medium uppercase text-neutral-600">
                  Rank
                </TableHead>
                <TableHead className="text-xs font-medium uppercase text-neutral-600">
                  Executive
                </TableHead>
                <TableHead className="text-right text-xs font-medium uppercase text-neutral-600">
                  Score
                </TableHead>
                <TableHead className="w-24 text-center text-xs font-medium uppercase text-neutral-600">
                  Trend
                </TableHead>
                <TableHead className="w-24 text-center text-xs font-medium uppercase text-neutral-600">
                  Tier
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rest.map((entry) => (
                <TableRow key={entry.userId} className="border-b border-neutral-100">
                  <TableCell className="font-medium text-neutral-900">#{entry.rank}</TableCell>
                  <TableCell className="font-medium text-neutral-900">{entry.userName}</TableCell>
                  <TableCell className="text-right font-mono text-neutral-700">
                    {formatScore(entry.score, metric)}
                  </TableCell>
                  <TableCell className="text-center text-sm">
                    <TrendArrow current={entry.rank} previous={entry.previousRank} />
                  </TableCell>
                  <TableCell className="text-center">
                    {entry.achievementTier && (
                      <Badge className={TIER_COLORS[entry.achievementTier]}>
                        {entry.achievementTier.charAt(0).toUpperCase() +
                          entry.achievementTier.slice(1)}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
