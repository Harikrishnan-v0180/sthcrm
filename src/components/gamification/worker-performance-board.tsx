'use client';

import { useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Phone,
  MapPin,
  TrendingUp,
  Trophy,
  Search,
  Flame,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { gamificationApi } from '@/lib/api/client';
import type {
  AchievementTier,
  LeaderboardCycle,
  LeaderboardMetric,
  LeaderboardRankingResponse,
  StreakResponse,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

const METRIC_CONFIG: Record<
  LeaderboardMetric,
  { label: string; shortLabel: string; icon: React.ElementType; color: string; barColor: string }
> = {
  bookings: {
    label: 'Bookings',
    shortLabel: 'Booked',
    icon: Trophy,
    color: 'text-success-700',
    barColor: 'bg-success-500',
  },
  site_visits: {
    label: 'Site Visits',
    shortLabel: 'Visits',
    icon: MapPin,
    color: 'text-brand-yellow-700',
    barColor: 'bg-brand-yellow-500',
  },
  calls_connected: {
    label: 'Calls Connected',
    shortLabel: 'Calls',
    icon: Phone,
    color: 'text-info-600',
    barColor: 'bg-info-500',
  },
  conversion_rate: {
    label: 'Conversion',
    shortLabel: 'Conv %',
    icon: TrendingUp,
    color: 'text-brand-red-600',
    barColor: 'bg-brand-red-500',
  },
};

const CYCLE_OPTIONS: { value: LeaderboardCycle; label: string }[] = [
  { value: 'daily', label: 'Today' },
  { value: 'weekly', label: 'This Week' },
  { value: 'monthly', label: 'This Month' },
];

const SORT_OPTIONS: { value: LeaderboardMetric; label: string }[] = [
  { value: 'bookings', label: 'Bookings' },
  { value: 'site_visits', label: 'Site Visits' },
  { value: 'calls_connected', label: 'Calls' },
  { value: 'conversion_rate', label: 'Conversion' },
];

const TIER_COLORS: Record<AchievementTier, string> = {
  bronze: 'bg-orange-100 text-orange-700',
  silver: 'bg-neutral-200 text-neutral-700',
  gold: 'bg-yellow-100 text-yellow-800',
  diamond: 'bg-cyan-100 text-cyan-700',
};

interface WorkerRow {
  userId: string;
  userName: string;
  scores: Record<LeaderboardMetric, number>;
  ranks: Record<LeaderboardMetric, number>;
  previousRanks: Record<LeaderboardMetric, number | null>;
  tier: AchievementTier | null;
}

function formatScore(score: number, metric: LeaderboardMetric): string {
  if (metric === 'conversion_rate') return `${score.toFixed(1)}%`;
  return String(Math.round(score));
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function TrendIndicator({
  current,
  previous,
}: {
  current: number;
  previous: number | null;
}) {
  if (previous === null || previous === current) {
    return (
      <span className="inline-flex items-center text-xs text-neutral-400">
        <Minus className="size-3" />
      </span>
    );
  }
  if (current < previous) {
    return (
      <span className="text-success-700 inline-flex items-center gap-0.5 text-xs font-medium">
        <ArrowUpRight className="size-3" />
        {previous - current}
      </span>
    );
  }
  return (
    <span className="text-brand-red-600 inline-flex items-center gap-0.5 text-xs font-medium">
      <ArrowDownRight className="size-3" />
      {current - previous}
    </span>
  );
}

interface WorkerPerformanceBoardProps {
  streaks: StreakResponse[];
}

export function WorkerPerformanceBoard({ streaks }: WorkerPerformanceBoardProps) {
  const [cycle, setCycle] = useState<LeaderboardCycle>('monthly');
  const [sortBy, setSortBy] = useState<LeaderboardMetric>('bookings');
  const [search, setSearch] = useState('');

  // Fire one query per metric in parallel — cycle is shared.
  const metricQueries = useQueries({
    queries: (Object.keys(METRIC_CONFIG) as LeaderboardMetric[]).map((metric) => ({
      queryKey: ['leaderboard', metric, cycle],
      queryFn: () =>
        gamificationApi.leaderboard(metric, cycle).then((res) => res.data),
      refetchInterval: 120000,
      staleTime: 60000,
    })),
  });

  const isLoading = metricQueries.some((q) => q.isLoading);

  const rows: WorkerRow[] = useMemo(() => {
    const byUser: Record<string, WorkerRow> = {};
    const metricKeys = Object.keys(METRIC_CONFIG) as LeaderboardMetric[];

    metricQueries.forEach((q, i) => {
      const metric = metricKeys[i];
      const entries = (q.data ?? []) as LeaderboardRankingResponse[];
      for (const entry of entries) {
        if (!byUser[entry.userId]) {
          byUser[entry.userId] = {
            userId: entry.userId,
            userName: entry.userName,
            scores: { bookings: 0, site_visits: 0, calls_connected: 0, conversion_rate: 0 },
            ranks: { bookings: 0, site_visits: 0, calls_connected: 0, conversion_rate: 0 },
            previousRanks: {
              bookings: null,
              site_visits: null,
              calls_connected: null,
              conversion_rate: null,
            },
            tier: entry.achievementTier,
          };
        }
        byUser[entry.userId].scores[metric] = entry.score;
        byUser[entry.userId].ranks[metric] = entry.rank;
        byUser[entry.userId].previousRanks[metric] = entry.previousRank;
        // Prefer the highest tier seen across metrics.
        if (entry.achievementTier && !byUser[entry.userId].tier) {
          byUser[entry.userId].tier = entry.achievementTier;
        }
      }
    });

    let result = Object.values(byUser);

    // Filter by search.
    if (search.trim()) {
      const needle = search.trim().toLowerCase();
      result = result.filter((r) => r.userName.toLowerCase().includes(needle));
    }

    // Sort by the chosen metric (desc).
    result.sort((a, b) => b.scores[sortBy] - a.scores[sortBy]);
    return result;
  }, [metricQueries, search, sortBy]);

  // Max per metric — used to normalize progress bars.
  const maxByMetric = useMemo(() => {
    const m: Record<LeaderboardMetric, number> = {
      bookings: 0,
      site_visits: 0,
      calls_connected: 0,
      conversion_rate: 0,
    };
    for (const row of rows) {
      for (const metric of Object.keys(m) as LeaderboardMetric[]) {
        if (row.scores[metric] > m[metric]) m[metric] = row.scores[metric];
      }
    }
    // Guard against /0 in the bar width calc; conversion_rate should target 100.
    if (m.conversion_rate < 100) m.conversion_rate = 100;
    return m;
  }, [rows]);

  // Streak by userId for the badge on each card.
  const streaksByUserId = useMemo(() => {
    const map: Record<string, StreakResponse> = {};
    for (const s of streaks) {
      // StreakResponse doesn't include userId in the current type — fallback to skipping if absent.
      const anyS = s as StreakResponse & { userId?: string };
      if (anyS.userId) map[anyS.userId] = s;
    }
    return map;
  }, [streaks]);

  return (
    <div className="space-y-4">
      {/* Controls — stacks on mobile */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <Select value={cycle} onValueChange={(v) => setCycle(v as LeaderboardCycle)}>
          <SelectTrigger className="w-full sm:w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CYCLE_OPTIONS.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as LeaderboardMetric)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                Sort by {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative col-span-2 sm:col-span-1 sm:ml-auto sm:w-64">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            type="search"
            placeholder="Search workers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9 text-sm"
          />
        </div>
      </div>

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-lg border border-neutral-200 bg-neutral-50"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-neutral-500">
          <Trophy className="size-10 text-neutral-300" />
          <p className="text-sm">
            {search ? 'No workers match your search' : 'No performance data yet'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((worker, idx) => (
            <WorkerCard
              key={worker.userId}
              worker={worker}
              rank={idx + 1}
              maxByMetric={maxByMetric}
              streak={streaksByUserId[worker.userId]}
              sortedBy={sortBy}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function WorkerCard({
  worker,
  rank,
  maxByMetric,
  streak,
  sortedBy,
}: {
  worker: WorkerRow;
  rank: number;
  maxByMetric: Record<LeaderboardMetric, number>;
  streak?: StreakResponse;
  sortedBy: LeaderboardMetric;
}) {
  const initials = getInitials(worker.userName);
  const rankBadge =
    rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 transition-all duration-200 hover:border-neutral-300 hover:shadow-md">
      {/* Header: avatar + name + rank */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="bg-brand-red-100 text-brand-red-700 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-neutral-900">
              {worker.userName}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500">
              <span>
                Rank #{worker.ranks[sortedBy] || rank} in {METRIC_CONFIG[sortedBy].shortLabel}
              </span>
              <TrendIndicator
                current={worker.ranks[sortedBy] || rank}
                previous={worker.previousRanks[sortedBy]}
              />
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {rankBadge && <span className="text-xl leading-none">{rankBadge}</span>}
          {worker.tier && (
            <Badge className={cn('text-[10px]', TIER_COLORS[worker.tier])}>
              {worker.tier.charAt(0).toUpperCase() + worker.tier.slice(1)}
            </Badge>
          )}
          {streak && streak.currentCount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-orange-700">
              <Flame className="size-3" />
              {streak.currentCount}d
            </span>
          )}
        </div>
      </div>

      {/* Metric progress bars */}
      <div className="space-y-2.5">
        {(Object.keys(METRIC_CONFIG) as LeaderboardMetric[]).map((metric) => {
          const config = METRIC_CONFIG[metric];
          const Icon = config.icon;
          const score = worker.scores[metric];
          const max = Math.max(maxByMetric[metric], 1);
          const pct = Math.min(100, (score / max) * 100);
          const isSortMetric = metric === sortedBy;

          return (
            <div key={metric} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={cn(
                    'flex items-center gap-1.5',
                    isSortMetric ? 'font-semibold text-neutral-900' : 'text-neutral-600',
                  )}
                >
                  <Icon className={cn('size-3', config.color)} />
                  {config.shortLabel}
                </span>
                <span
                  className={cn(
                    'font-mono tabular-nums',
                    isSortMetric ? 'font-semibold text-neutral-900' : 'text-neutral-700',
                  )}
                >
                  {formatScore(score, metric)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500 ease-out',
                    config.barColor,
                    isSortMetric ? 'opacity-100' : 'opacity-70',
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
