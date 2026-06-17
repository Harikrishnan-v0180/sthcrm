'use client';

import { Flame, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { StreakResponse } from '@/lib/api/types';

const STREAK_LABELS: Record<string, { label: string; icon: typeof Flame }> = {
  calls: { label: 'Call Streak', icon: Flame },
  followups: { label: 'Follow-up Streak', icon: Zap },
};

interface StreakDisplayProps {
  streaks: StreakResponse[];
}

export function StreakDisplay({ streaks }: StreakDisplayProps) {
  if (streaks.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-neutral-500">
          No streak data yet. Start meeting your daily quotas!
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {streaks.map((streak) => {
        const config = STREAK_LABELS[streak.streakType] ?? {
          label: streak.streakType,
          icon: Flame,
        };
        const Icon = config.icon;
        const isActive = streak.currentCount > 0;

        return (
          <Card key={streak.streakType}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                <Icon
                  className={`size-4 ${isActive ? 'text-orange-500' : 'text-neutral-400'}`}
                />
                {config.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-3xl font-bold ${
                    isActive ? 'text-orange-600' : 'text-neutral-400'
                  }`}
                >
                  {streak.currentCount}
                </span>
                <span className="text-sm text-neutral-500">
                  day{streak.currentCount !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Best: {streak.longestCount} days</span>
                <span>Quota: {streak.dailyQuota}/day</span>
              </div>

              {/* Streak visual — last 7 dots */}
              <div className="flex gap-1">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className={`size-3 rounded-full ${
                      i < streak.currentCount
                        ? 'bg-orange-500'
                        : 'bg-neutral-200'
                    }`}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
