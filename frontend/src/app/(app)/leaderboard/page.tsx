'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { gamificationApi } from '@/lib/api/client';
import { MetricSelector } from '@/components/gamification/metric-selector';
import { LeaderboardTable } from '@/components/gamification/leaderboard-table';
import { LeaderboardSkeleton } from '@/components/gamification/leaderboard-skeleton';
import { AchievementCard } from '@/components/gamification/achievement-card';
import { StreakDisplay } from '@/components/gamification/streak-display';
import { RecognitionFeed } from '@/components/gamification/recognition-feed';
import { RecognitionForm } from '@/components/gamification/recognition-form';
import { WorkerPerformanceBoard } from '@/components/gamification/worker-performance-board';
import { useAuthStore } from '@/lib/store/auth-store';
import type { LeaderboardMetric, LeaderboardCycle } from '@/lib/api/types';

const MANAGER_ROLES = ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD'];

export default function LeaderboardPage() {
  const { user } = useAuthStore();
  const [metric, setMetric] = useState<LeaderboardMetric>('bookings');
  const [cycle, setCycle] = useState<LeaderboardCycle>('monthly');

  const isManager = user?.role !== undefined && MANAGER_ROLES.includes(user.role);

  const { data: rankings, isLoading: rankingsLoading } = useQuery({
    queryKey: ['leaderboard', metric, cycle],
    queryFn: () => gamificationApi.leaderboard(metric, cycle).then((res) => res.data),
    refetchInterval: 120000,
  });

  const { data: achievementsData, isLoading: achievementsLoading } = useQuery({
    queryKey: ['achievements'],
    queryFn: () => gamificationApi.achievements().then((res) => res.data),
  });

  const { data: streaks } = useQuery({
    queryKey: ['streaks'],
    queryFn: () => gamificationApi.streaks().then((res) => res.data),
  });

  const { data: recognitionData } = useQuery({
    queryKey: ['recognition'],
    queryFn: () => gamificationApi.recognition(0, 50).then((res) => res.data),
  });

  const achievements = achievementsData?.achievements ?? [];
  const recognitionPosts = recognitionData?.content ?? [];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-semibold text-neutral-900">
            <Trophy className="text-brand-yellow-500 size-6" />
            Performance
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Per-worker performance, rankings, achievements, and recognition
          </p>
        </div>
      </div>

      <Tabs defaultValue="workers" className="space-y-4">
        <TabsList className="w-full overflow-x-auto sm:w-auto">
          <TabsTrigger value="workers" className="flex-1 sm:flex-initial">
            Workers
          </TabsTrigger>
          <TabsTrigger value="rankings" className="flex-1 sm:flex-initial">
            Rankings
          </TabsTrigger>
          <TabsTrigger value="achievements" className="flex-1 sm:flex-initial">
            Achievements
          </TabsTrigger>
          <TabsTrigger value="recognition" className="flex-1 sm:flex-initial">
            Recognition
          </TabsTrigger>
        </TabsList>

        {/* Workers — per-worker performance board */}
        <TabsContent value="workers" className="space-y-4">
          <WorkerPerformanceBoard streaks={streaks ?? []} />
        </TabsContent>

        {/* Rankings Tab — single-metric ranking */}
        <TabsContent value="rankings" className="space-y-4">
          <MetricSelector
            metric={metric}
            cycle={cycle}
            onMetricChange={setMetric}
            onCycleChange={setCycle}
          />

          {streaks && streaks.length > 0 && <StreakDisplay streaks={streaks} />}

          {rankingsLoading ? (
            <LeaderboardSkeleton />
          ) : (
            <LeaderboardTable entries={rankings ?? []} metric={metric} />
          )}
        </TabsContent>

        {/* Achievements Tab */}
        <TabsContent value="achievements" className="space-y-4">
          {achievementsLoading ? (
            <LeaderboardSkeleton />
          ) : achievements.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-neutral-500">
              <Trophy className="size-10 text-neutral-300" />
              <p className="text-sm">No achievements configured yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {achievements.map((a) => (
                <AchievementCard key={a.id} achievement={a} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Recognition Tab */}
        <TabsContent value="recognition" className="space-y-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {isManager && (
              <div className="lg:col-span-1">
                <RecognitionForm />
              </div>
            )}
            <div className={isManager ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <RecognitionFeed posts={recognitionPosts} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
