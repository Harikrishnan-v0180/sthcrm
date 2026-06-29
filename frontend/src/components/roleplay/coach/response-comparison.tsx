'use client';

import { ArrowRight, TrendingUp, CheckCircle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RetryAttempt } from '@/lib/api/types';

interface ResponseComparisonProps {
  retry: RetryAttempt;
}

function improvementLabel(improvement: number): string {
  if (improvement >= 40) return 'Excellent Improvement';
  if (improvement >= 20) return 'Good Improvement';
  if (improvement >= 5) return 'Some Improvement';
  if (improvement > 0) return 'Slight Improvement';
  return 'No Change';
}

function improvementColor(improvement: number): string {
  if (improvement >= 40) return 'text-emerald-600';
  if (improvement >= 20) return 'text-blue-600';
  if (improvement >= 5) return 'text-amber-600';
  return 'text-neutral-500';
}

export function ResponseComparison({ retry }: ResponseComparisonProps) {
  const { improvement } = retry;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <TrendingUp className="size-4 text-violet-500" />
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
          Original vs Improved
        </p>
      </div>

      {/* Score improvement hero */}
      <div className="flex items-center justify-center gap-4 rounded-xl bg-gradient-to-r from-neutral-50 to-violet-50 px-4 py-3">
        <div className="text-center">
          <p className="text-2xl font-bold text-neutral-700">{retry.originalScore}</p>
          <p className="text-[10px] text-neutral-400">Original</p>
        </div>
        <div className="flex flex-col items-center">
          <ArrowRight className="size-5 text-neutral-300" />
          <span className={cn('text-sm font-bold', improvementColor(improvement))}>
            {improvement >= 0 ? '+' : ''}{improvement}
          </span>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-violet-700">{retry.newScore}</p>
          <p className="text-[10px] text-neutral-400">Improved</p>
        </div>
      </div>

      <p className={cn('text-center text-sm font-semibold', improvementColor(improvement))}>
        {improvementLabel(improvement)}
      </p>

      {/* Responses */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-red-100 bg-red-50 p-3">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-red-400">Original Response</p>
          <p className="text-xs leading-relaxed text-neutral-700">{retry.originalResponse}</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Improved Response</p>
          <p className="text-xs leading-relaxed text-neutral-700">{retry.improvedResponse}</p>
        </div>
      </div>

      {/* Improved areas */}
      {retry.improvedAreas.length > 0 && (
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">What Improved</p>
          <ul className="space-y-1">
            {retry.improvedAreas.map((area, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-neutral-700">
                <CheckCircle className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                {area}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Remaining issues */}
      {retry.remainingIssues.length > 0 && (
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600">Still to Work On</p>
          <ul className="space-y-1">
            {retry.remainingIssues.map((issue, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-neutral-700">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                {issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Coach feedback */}
      {retry.coachFeedback && (
        <div className="rounded-xl border border-violet-100 bg-violet-50 px-3 py-2">
          <p className="text-xs italic text-violet-800">"{retry.coachFeedback}"</p>
        </div>
      )}
    </div>
  );
}
