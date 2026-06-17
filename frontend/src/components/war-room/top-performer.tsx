import { Crown } from 'lucide-react';
import type { WarRoomTopPerformer } from '@/lib/api/types';

interface TopPerformerProps {
  performer: WarRoomTopPerformer | null;
}

export function TopPerformer({ performer }: TopPerformerProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-6">
      <Crown className="size-10 text-yellow-500" />
      {performer ? (
        <>
          <p className="text-2xl font-bold text-white">{performer.userName}</p>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold tabular-nums text-yellow-500">
              {performer.bookingsToday}
            </span>
            <span className="text-sm text-neutral-400">
              booking{performer.bookingsToday !== 1 ? 's' : ''} today
            </span>
          </div>
        </>
      ) : (
        <p className="text-sm text-neutral-500">No bookings yet today</p>
      )}
      <p className="text-xs font-medium text-neutral-500">Top Performer</p>
    </div>
  );
}
