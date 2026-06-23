'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  History,
} from 'lucide-react';
import { rolePlayApi } from '@/lib/api/client';
import type { RolePlaySession, RolePlayStatus } from '@/lib/api/types';
import { getRolePlayLanguageLabel } from '@/lib/roleplay/languages';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const DIFFICULTY_LABEL: Record<string, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

const STATUS_CONFIG: Record<RolePlayStatus, { label: string; cls: string }> = {
  COMPLETED:            { label: 'Completed',   cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  EVALUATING:           { label: 'Evaluating',  cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  COMPLETING:           { label: 'Completing',  cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  PAUSED:               { label: 'Paused',      cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  LISTENING:            { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  EMPLOYEE_SPEAKING:    { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  PROCESSING:           { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  AI_SPEAKING:          { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  AI_PREPARING:         { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  FINALIZING_TRANSCRIPT:{ label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  RECONNECTING:         { label: 'In Progress', cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  CONNECTING:           { label: 'Connecting',  cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  READY:                { label: 'Ready',       cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  FAILED:               { label: 'Failed',      cls: 'border-red-200 bg-red-50 text-red-600' },
  CREATED:              { label: 'Not Started', cls: 'border-neutral-200 bg-neutral-50 text-neutral-500' },
};

const ACTIVE_STATUSES: RolePlayStatus[] = [
  'LISTENING', 'EMPLOYEE_SPEAKING', 'PROCESSING', 'AI_SPEAKING',
  'AI_PREPARING', 'FINALIZING_TRANSCRIPT', 'CONNECTING', 'READY',
  'RECONNECTING',
];

const PAGE_SIZE = 15;

export default function RolePlayHistoryPage() {
  const router = useRouter();
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ['roleplay-sessions-history', page],
    queryFn: () => rolePlayApi.listMySessions(page, PAGE_SIZE),
    staleTime: 30_000,
  });

  const pageData = data?.data as
    | { content?: RolePlaySession[]; totalPages?: number; totalElements?: number }
    | undefined;
  const sessions: RolePlaySession[] = pageData?.content ?? [];
  const totalPages = pageData?.totalPages ?? 1;
  const totalElements = pageData?.totalElements ?? 0;

  function handleRowClick(s: RolePlaySession) {
    if (s.status === 'COMPLETED') {
      router.push(`/roleplay/result/${s.id}`);
    } else if (ACTIVE_STATUSES.includes(s.status) || s.status === 'PAUSED') {
      router.push(`/roleplay/session/${s.id}`);
    }
  }

  function isClickable(s: RolePlaySession) {
    return s.status === 'COMPLETED' || ACTIVE_STATUSES.includes(s.status) || s.status === 'PAUSED';
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <button
        type="button"
        onClick={() => router.push('/roleplay')}
        className="flex w-fit items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700"
      >
        <ArrowLeft className="size-4" />
        Back to Role-Play
      </button>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="size-5 text-neutral-400" />
          <h1 className="text-lg font-semibold text-neutral-900">Session History</h1>
          {totalElements > 0 && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-500">
              {totalElements}
            </span>
          )}
        </div>
        <Button
          className="bg-brand-red-600 text-white hover:bg-brand-red-700"
          onClick={() => router.push('/roleplay')}
        >
          New Session
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-neutral-400" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <History className="size-8 text-neutral-200" />
            <p className="text-sm text-neutral-500">No sessions yet.</p>
            <Button
              size="sm"
              className="mt-1 bg-brand-red-600 text-white hover:bg-brand-red-700"
              onClick={() => router.push('/roleplay')}
            >
              Start your first session
            </Button>
          </div>
        ) : (
          <>
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_140px_110px_80px_90px_36px] gap-3 border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              <span>Scenario / Persona</span>
              <span>Language</span>
              <span>Difficulty</span>
              <span>Score</span>
              <span>Status</span>
              <span />
            </div>

            <div className="divide-y divide-neutral-100">
              {sessions.map((s) => {
                const statusCfg = STATUS_CONFIG[s.status] ?? STATUS_CONFIG.CREATED;
                const clickable = isClickable(s);
                const date = new Date(s.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: '2-digit',
                });
                const score = (s as RolePlaySession & { overallScore?: number }).overallScore;

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleRowClick(s)}
                    disabled={!clickable}
                    className={cn(
                      'grid w-full grid-cols-[1fr_140px_110px_80px_90px_36px] items-center gap-3 px-4 py-3 text-left transition-colors',
                      clickable ? 'hover:bg-neutral-50' : 'cursor-default opacity-60',
                    )}
                  >
                    {/* Scenario + persona + date */}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-neutral-900">
                        {s.scenarioName}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-neutral-400">
                        {s.personaName} &middot; {date}
                      </div>
                    </div>

                    {/* Language */}
                    <span className="text-xs text-neutral-600">
                      {getRolePlayLanguageLabel(s.languageCode)}
                    </span>

                    {/* Difficulty */}
                    <span className="text-xs text-neutral-600">
                      {DIFFICULTY_LABEL[s.difficulty] ?? s.difficulty}
                    </span>

                    {/* Score */}
                    <span className="text-sm font-semibold text-neutral-800">
                      {score != null ? `${score}/100` : '—'}
                    </span>

                    {/* Status badge */}
                    <Badge className={cn('border text-xs', statusCfg.cls)}>
                      {statusCfg.label}
                    </Badge>

                    <ChevronRight
                      className={cn(
                        'size-4 flex-shrink-0',
                        clickable ? 'text-neutral-300' : 'text-transparent',
                      )}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-neutral-500">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
