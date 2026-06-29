'use client';

import { Brain, CheckCircle, Target, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OverallScoreCard } from './overall-score-card';
import { CoachRadarChart } from './coach-radar-chart';
import type { RolePlayEvaluation, CategoryScore } from '@/lib/api/types';

const CAT_LABELS: Record<string, string> = {
  OPENING_AND_PROFESSIONALISM: 'Opening & Professionalism',
  LEAD_QUALIFICATION: 'Lead Qualification',
  ACTIVE_LISTENING: 'Active Listening',
  PROJECT_KNOWLEDGE: 'Project Knowledge',
  OBJECTION_HANDLING: 'Objection Handling',
  COMMUNICATION_CLARITY: 'Communication Clarity',
  COMPLIANCE_AND_ACCURACY: 'Compliance & Accuracy',
  CLOSING_AND_NEXT_ACTION: 'Closing & Next Action',
};

interface ReviewPerformanceStepProps {
  evaluation: RolePlayEvaluation | null;
  categoryScores: CategoryScore[];
  isLoadingDebrief: boolean;
}

export function ReviewPerformanceStep({
  evaluation,
  categoryScores,
  isLoadingDebrief,
}: ReviewPerformanceStepProps) {
  const hasData = evaluation != null;
  const strengths = evaluation?.strengths?.slice(0, 2) ?? [];
  const improvements = evaluation?.improvementAreas?.slice(0, 2) ?? [];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">

        {/* Overview header */}
        <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-100">
              <Brain className="size-4 text-violet-600" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">AI Coach Debrief Overview</h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                Review your performance below, then click{' '}
                <strong className="font-semibold text-violet-600">Start Review Conversation</strong>{' '}
                to begin your guided coaching session.
              </p>
            </div>
          </div>
        </div>

        {hasData ? (
          <>
            {/* Overall score ring */}
            <OverallScoreCard evaluation={evaluation} />

            {/* Strengths & improvements grid */}
            {(strengths.length > 0 || improvements.length > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {strengths.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-emerald-100 bg-emerald-50 p-3"
                  >
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <CheckCircle className="size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                        Strength
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-700">{s}</p>
                  </div>
                ))}
                {improvements.map((a, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-amber-100 bg-amber-50 p-3"
                  >
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <Target className="size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        Focus Area
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-700">{a}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Category score bars */}
            {categoryScores.length > 0 && (
              <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  Category Breakdown
                </p>
                <div className="space-y-3">
                  {categoryScores.map(cs => {
                    const pct = cs.maximumScore > 0
                      ? Math.round((cs.score / cs.maximumScore) * 100)
                      : 0;
                    const label = CAT_LABELS[cs.category] ?? cs.category;
                    const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
                    const textColor = pct >= 70 ? 'text-emerald-700' : pct >= 50 ? 'text-amber-700' : 'text-red-600';

                    return (
                      <div key={cs.category}>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-neutral-600">{label}</span>
                          <span className={cn('text-[11px] font-bold tabular-nums', textColor)}>
                            {cs.score}/{cs.maximumScore}
                            <span className="ml-1 font-normal text-neutral-400">({pct}%)</span>
                          </span>
                        </div>
                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-neutral-100"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={label}
                        >
                          <div
                            className={cn('h-full rounded-full transition-all duration-700', barColor)}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Radar chart */}
            {categoryScores.length > 2 && (
              <CoachRadarChart categoryScores={categoryScores} />
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-neutral-100 bg-white p-10 text-center shadow-sm">
            {isLoadingDebrief ? (
              <div className="flex flex-col items-center gap-2">
                <div className="size-8 animate-spin rounded-full border-2 border-neutral-200 border-t-violet-500" />
                <p className="text-sm text-neutral-400">Loading performance data…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Info className="size-6 text-neutral-300" aria-hidden="true" />
                <p className="text-sm text-neutral-400">
                  Evaluation data is not yet available.
                </p>
                <p className="text-xs text-neutral-300">
                  The debrief cannot begin until evaluation is complete.
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
