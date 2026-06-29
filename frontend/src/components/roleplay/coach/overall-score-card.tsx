'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RolePlayEvaluation, PerformanceBand } from '@/lib/api/types';

interface OverallScoreCardProps {
  evaluation: RolePlayEvaluation;
}

const BAND_CONFIG: Record<string, { label: string; color: string; bg: string; text: string }> = {
  CRITICAL_COACHING_REQUIRED: { label: 'Critical Coaching Required', color: '#dc2626', bg: 'bg-red-50', text: 'text-red-700' },
  NEEDS_IMPROVEMENT: { label: 'Needs Improvement', color: '#f97316', bg: 'bg-orange-50', text: 'text-orange-700' },
  DEVELOPING: { label: 'Developing', color: '#f59e0b', bg: 'bg-amber-50', text: 'text-amber-700' },
  GOOD: { label: 'Good', color: '#10b981', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  VERY_GOOD: { label: 'Very Good', color: '#3b82f6', bg: 'bg-blue-50', text: 'text-blue-700' },
  EXCELLENT: { label: 'Excellent', color: '#7c3aed', bg: 'bg-violet-50', text: 'text-violet-700' },
};

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  return (
    <svg viewBox="0 0 100 100" className="size-28">
      <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="10" />
      <circle
        cx="50" cy="50" r={r}
        fill="none" stroke={color} strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={offset}
        transform="rotate(-90 50 50)"
        style={{ transition: 'stroke-dashoffset 1s ease' }}
      />
      <text x="50" y="46" textAnchor="middle" fontSize="20" fontWeight="700" fill={color}>
        {score}
      </text>
      <text x="50" y="62" textAnchor="middle" fontSize="9" fill="#94a3b8">/ 100</text>
    </svg>
  );
}

export function OverallScoreCard({ evaluation }: OverallScoreCardProps) {
  // Never default to 0 — null means score is unavailable (evaluation failed/pending)
  const score = evaluation.overallScore;
  const hasScore = score !== null && score !== undefined;
  const band = evaluation.performanceBand;
  const cfg = band ? BAND_CONFIG[band] : null;
  const color = cfg?.color ?? '#94a3b8';

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">
        Overall Score
      </p>
      <div className="flex items-center gap-4">
        {hasScore ? (
          <ScoreRing score={score as number} color={color} />
        ) : (
          <div className="flex size-28 items-center justify-center rounded-full border-[10px] border-neutral-100">
            <span className="text-base font-bold text-neutral-300">N/A</span>
          </div>
        )}
        <div className="space-y-1">
          {hasScore && cfg ? (
            <span className={cn('inline-block rounded-full px-2.5 py-1 text-xs font-semibold', cfg.bg, cfg.text)}>
              {cfg.label}
            </span>
          ) : !hasScore ? (
            <span className="inline-block rounded-full bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-400">
              Score unavailable
            </span>
          ) : null}
          {evaluation.primaryStrength && (
            <p className="text-xs text-neutral-500 leading-relaxed line-clamp-2">
              <span className="font-medium text-emerald-600">Strength: </span>
              {evaluation.primaryStrength}
            </p>
          )}
          {evaluation.primaryImprovement && (
            <p className="text-xs text-neutral-500 leading-relaxed line-clamp-2">
              <span className="font-medium text-amber-600">Improve: </span>
              {evaluation.primaryImprovement}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
