'use client';

import { useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, MapPin, Phone, UserPlus } from 'lucide-react';
import { dashboardApi } from '@/lib/api/client';
import { WarRoomHeader } from '@/components/war-room/war-room-header';
import { KpiTile } from '@/components/war-room/kpi-tile';
import { TargetRing } from '@/components/war-room/target-ring';
import { TopPerformer } from '@/components/war-room/top-performer';
import { ActivityFeed } from '@/components/war-room/activity-feed';

function playKaChing() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 0.05);
    osc.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);

    // Second tone for richer sound
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2400, ctx.currentTime + 0.15);
    osc2.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.25);
    gain2.gain.setValueAtTime(0.2, ctx.currentTime + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc2.start(ctx.currentTime + 0.15);
    osc2.stop(ctx.currentTime + 0.5);
  } catch {
    // Silently ignore audio errors (e.g. autoplay restrictions)
  }
}

export default function WarRoomPage() {
  const prevBookings = useRef<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['war-room'],
    queryFn: () => dashboardApi.warRoom().then((res) => res.data),
    refetchInterval: 15000,
  });

  const checkAndPlaySound = useCallback(() => {
    if (!data) return;
    if (prevBookings.current !== null && data.bookingsToday > prevBookings.current) {
      playKaChing();
    }
    prevBookings.current = data.bookingsToday;
  }, [data]);

  useEffect(() => {
    checkAndPlaySound();
  }, [checkAndPlaySound]);

  if (isLoading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-10 animate-spin rounded-full border-4 border-neutral-700 border-t-white" />
          <p className="text-sm text-neutral-500">Loading War Room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <WarRoomHeader />

      <main className="flex flex-1 flex-col gap-6 p-8">
        {/* KPI Row */}
        <div className="grid grid-cols-5 gap-4">
          <KpiTile label="Bookings Today" value={data.bookingsToday} icon={CalendarCheck} color="text-green-500" />
          <KpiTile label="Visits Today" value={data.visitsToday} icon={MapPin} color="text-blue-500" />
          <KpiTile label="Calls Today" value={data.callsToday} icon={Phone} color="text-purple-500" />
          <KpiTile label="New Leads Today" value={data.newLeadsToday} icon={UserPlus} color="text-orange-500" />
          <TargetRing
            monthlyBookings={data.monthlyBookings}
            monthlyTarget={data.monthlyTarget}
            targetProgress={data.targetProgress}
          />
        </div>

        {/* Bottom Row */}
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-4">
          <TopPerformer performer={data.topPerformer} />
          <div className="col-span-2">
            <ActivityFeed activities={data.recentActivity} />
          </div>
        </div>
      </main>
    </div>
  );
}
