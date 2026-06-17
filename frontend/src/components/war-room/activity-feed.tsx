'use client';

import { useEffect, useRef } from 'react';
import { Activity } from 'lucide-react';
import type { WarRoomActivityItem } from '@/lib/api/types';

interface ActivityFeedProps {
  activities: WarRoomActivityItem[];
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to top when new activities arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activities]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-neutral-800 bg-neutral-900">
      <div className="flex items-center gap-2 border-b border-neutral-800 px-6 py-4">
        <Activity className="size-5 text-blue-400" />
        <h2 className="text-sm font-semibold text-neutral-300">Recent Activity</h2>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-3">
        {activities.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-600">No recent activity</p>
        ) : (
          <ul className="space-y-3">
            {activities.map((item, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 text-xs tabular-nums text-neutral-600">
                  {new Date(item.timestamp).toLocaleTimeString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-neutral-300">
                    <span className="font-medium text-white">{item.actorName}</span>{' '}
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
