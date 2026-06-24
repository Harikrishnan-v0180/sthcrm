'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Users, Trophy, AlertTriangle, ChevronRight } from 'lucide-react';
import { rolePlayApi } from '@/lib/api/client';
import type { RolePlaySession, RolePlayAnalyticsOverview } from '@/lib/api/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { RolePlayNav } from '@/components/roleplay/roleplay-nav';

const DIFFICULTY_LABEL: Record<string, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

export default function RolePlayAnalyticsPage() {
  const router = useRouter();
  const [employeeId] = useState('');
  const [projectId] = useState('');

  const { data: overviewData } = useQuery({
    queryKey: ['roleplay-analytics-overview', { employeeId, projectId }],
    queryFn: () =>
      rolePlayApi.getAnalyticsOverview({
        employeeId: employeeId || undefined,
        projectId: projectId || undefined,
      }),
  });

  const { data: sessionsData } = useQuery({
    queryKey: ['roleplay-analytics-sessions', { employeeId, projectId }],
    queryFn: () =>
      rolePlayApi.listAnalyticsSessions({
        employeeId: employeeId || undefined,
        projectId: projectId || undefined,
        size: 20,
      }),
  });

  const overview = overviewData?.data as RolePlayAnalyticsOverview | undefined;
  const sessions: RolePlaySession[] =
    (sessionsData?.data as { content?: RolePlaySession[] } | undefined)?.content ?? [];

  return (
    <div className="space-y-6">
      <RolePlayNav />

      {/* Page header */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-semibold text-neutral-900">
            <BarChart3 className="size-6 text-brand-red-600" />
            Role-Play Analytics
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Team performance across practice sessions
          </p>
        </div>
      </header>

      {/* Overview stat cards */}
      {overview && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard
            icon={<Trophy className="size-4 text-brand-yellow-500" />}
            label="Sessions Completed"
            value={String(overview.totalCompleted)}
          />
          <StatCard
            icon={<BarChart3 className="size-4 text-brand-red-600" />}
            label="Average Score"
            value={`${overview.averageScore}/100`}
            valueColor={
              overview.averageScore >= 80
                ? 'text-emerald-600'
                : overview.averageScore >= 60
                  ? 'text-amber-600'
                  : 'text-red-600'
            }
          />
          <StatCard
            icon={<Users className="size-4 text-blue-500" />}
            label="Active Employees"
            value="—"
          />
          <StatCard
            icon={<AlertTriangle className="size-4 text-amber-500" />}
            label="Compliance Alerts"
            value="—"
          />
        </div>
      )}

      {/* Recent sessions table */}
      <Card>
        <CardHeader className="border-b border-neutral-100">
          <CardTitle className="text-sm font-semibold text-neutral-700">Recent Sessions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BarChart3 className="mb-2 size-8 text-neutral-200" />
              <p className="text-sm text-neutral-500">No completed sessions found.</p>
              <p className="mt-0.5 text-xs text-neutral-400">
                Sessions will appear here once employees complete practice rounds.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => router.push(`/roleplay/result/${s.id}`)}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-neutral-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900">
                      {s.scenarioName}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-neutral-500">
                      {s.personaName} · {DIFFICULTY_LABEL[s.difficulty] ?? s.difficulty} ·{' '}
                      {s.languageCode}
                    </div>
                  </div>
                  <Badge
                    className={cn(
                      'border text-xs',
                      s.status === 'COMPLETED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : s.status === 'LISTENING' || s.status === 'AI_SPEAKING' || s.status === 'PROCESSING'
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-600',
                    )}
                  >
                    {s.status}
                  </Badge>
                  <div className="text-xs text-neutral-400 tabular-nums">
                    {new Date(s.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </div>
                  <ChevronRight className="size-4 flex-shrink-0 text-neutral-300" />
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  valueColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          {icon}
          {label}
        </div>
        <div className={cn('text-2xl font-bold text-neutral-900', valueColor)}>{value}</div>
      </CardContent>
    </Card>
  );
}
