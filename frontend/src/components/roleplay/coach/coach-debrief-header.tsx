'use client';

import { ArrowLeft, Clock, Trophy, CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { RolePlaySession, RolePlayEvaluation } from '@/lib/api/types';

interface CoachDebriefHeaderProps {
  session: RolePlaySession | null;
  evaluation: RolePlayEvaluation | null;
  sessionId: string;
}

function formatDuration(startedAt: string | null, completedAt: string | null): string {
  if (!startedAt || !completedAt) return '—';
  const diffMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  const mins = Math.floor(diffMs / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function CoachDebriefHeader({ session, evaluation, sessionId }: CoachDebriefHeaderProps) {
  const router = useRouter();

  const shortId = sessionId.slice(0, 8).toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-100 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push(`/roleplay/result/${sessionId}`)}
              className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-800 transition-colors"
              aria-label="Back to Results"
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Back to Results</span>
            </button>

            <div className="h-5 w-px bg-neutral-200" />

            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-violet-500" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-900">
                    ROLEPLAY-{shortId}
                  </span>
                  <Badge className="bg-violet-50 text-violet-700 border-violet-200 text-[10px] font-medium">
                    AI Coach Debrief
                  </Badge>
                  {evaluation?.overallScore != null && (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                      <CheckCircle className="mr-0.5 size-3" />
                      Completed
                    </Badge>
                  )}
                </div>
                {session && (
                  <p className="text-xs text-neutral-400">
                    {session.scenarioName} · {session.personaName}
                    {session.difficulty && <> · {session.difficulty}</>}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-neutral-500">
            {session?.startedAt && (
              <div className="flex items-center gap-1">
                <Clock className="size-3.5" />
                <span>
                  {formatDuration(session.startedAt, session.completedAt)}
                  {session.maximumDurationSeconds && (
                    <> / {Math.floor(session.maximumDurationSeconds / 60)}:00</>
                  )}
                </span>
              </div>
            )}
            {evaluation?.overallScore != null && (
              <div className={cn(
                'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                evaluation.overallScore >= 80 ? 'bg-emerald-50 text-emerald-700' :
                evaluation.overallScore >= 60 ? 'bg-blue-50 text-blue-700' :
                evaluation.overallScore >= 40 ? 'bg-amber-50 text-amber-700' :
                'bg-red-50 text-red-700'
              )}>
                Score: {evaluation.overallScore}/100
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
