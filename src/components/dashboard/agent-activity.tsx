'use client';

import { useQuery } from '@tanstack/react-query';
import { usersApi } from '@/lib/api/client';
import { UserCheck, Users } from 'lucide-react';

export function AgentActivity() {
  const { data: usersPage, isLoading } = useQuery({
    queryKey: ['users-active-today'],
    queryFn: () => usersApi.list({ status: 'active', size: 200 }).then((res) => res.data),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3">
        <div className="skeleton-shimmer h-16 rounded-lg" />
        <div className="skeleton-shimmer h-16 rounded-lg" />
      </div>
    );
  }

  const users = usersPage?.content ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const activeToday = users.filter(
    (u) => u.lastLoginAt && u.lastLoginAt.slice(0, 10) === today,
  ).length;
  const totalTeam = users.length;
  const activePct = totalTeam > 0 ? Math.round((activeToday / totalTeam) * 100) : 0;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <UserCheck className="size-3.5 text-green-600" />
          <p className="text-[11px] font-medium tracking-wide text-neutral-500 uppercase">
            Active today
          </p>
        </div>
        <p className="font-display mt-1.5 text-2xl font-semibold text-neutral-900 tabular-nums">
          {activeToday}
          <span className="ml-1 text-sm font-medium text-neutral-400">/ {totalTeam}</span>
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-100">
          <div
            className="h-full rounded-full bg-green-500"
            style={{ width: `${activePct}%` }}
          />
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="size-3.5 text-neutral-500" />
          <p className="text-[11px] font-medium tracking-wide text-neutral-500 uppercase">
            Total team
          </p>
        </div>
        <p className="font-display mt-1.5 text-2xl font-semibold text-neutral-900 tabular-nums">
          {totalTeam}
        </p>
        <p className="mt-2 text-xs text-neutral-500">{activePct}% active</p>
      </div>
    </div>
  );
}
