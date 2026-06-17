'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { AchievementResponse } from '@/lib/api/types';

const TIER_STYLES: Record<string, { bg: string; text: string; border: string; icon: string }> = {
  bronze: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', icon: '🥉' },
  silver: { bg: 'bg-neutral-50', text: 'text-neutral-700', border: 'border-neutral-300', icon: '🥈' },
  gold: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-300', icon: '🥇' },
  diamond: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-300', icon: '💎' },
};

const METRIC_LABELS: Record<string, string> = {
  bookings: 'Bookings',
  site_visits: 'Site Visits',
  calls_connected: 'Calls Connected',
  conversion_rate: 'Conversion Rate',
};

interface AchievementCardProps {
  achievement: AchievementResponse;
}

export function AchievementCard({ achievement }: AchievementCardProps) {
  const style = TIER_STYLES[achievement.tier] ?? TIER_STYLES.bronze;
  const isUnlocked = achievement.unlockedAt !== null;
  const progress = Math.min((achievement.currentValue / achievement.threshold) * 100, 100);

  return (
    <Card className={`${style.border} ${isUnlocked ? style.bg : 'bg-white'} transition-colors`}>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <span className="text-2xl">{style.icon}</span>
          {isUnlocked ? (
            <Badge className={`${style.bg} ${style.text}`}>Unlocked</Badge>
          ) : (
            <Badge variant="outline" className="text-neutral-500">
              {achievement.currentValue}/{achievement.threshold}
            </Badge>
          )}
        </div>

        <div>
          <p className={`text-sm font-semibold ${style.text}`}>
            {achievement.tier.charAt(0).toUpperCase() + achievement.tier.slice(1)}
          </p>
          <p className="text-xs text-neutral-600">
            {METRIC_LABELS[achievement.metric] ?? achievement.metric}
          </p>
        </div>

        {/* Progress bar */}
        {!isUnlocked && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
            <div
              className={`h-full rounded-full transition-all ${
                progress >= 75 ? 'bg-green-500' : progress >= 50 ? 'bg-yellow-500' : 'bg-neutral-400'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {isUnlocked && achievement.unlockedAt && (
          <p className="text-xs text-neutral-500">
            Unlocked {new Date(achievement.unlockedAt).toLocaleDateString()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
