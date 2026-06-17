'use client';

import type { ScoreFactorBreakdown, FactorDetail } from '@/lib/api/types';

interface ScoreFactorsProps {
  factorsJson: string;
}

const FACTOR_ORDER: (keyof ScoreFactorBreakdown)[] = [
  'engagement',
  'recency',
  'pipelineStage',
  'sourceQuality',
  'budgetMatch',
];

const FACTOR_LABELS: Record<keyof ScoreFactorBreakdown, string> = {
  engagement: 'Engagement',
  recency: 'Recency',
  pipelineStage: 'Pipeline Stage',
  sourceQuality: 'Source Quality',
  budgetMatch: 'Budget Match',
};

function FactorBar({ factor, label }: { factor: FactorDetail; label: string }) {
  const pct = Math.min(Math.max(factor.rawScore, 0), 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-700">{label}</span>
        <span className="text-xs tabular-nums text-neutral-500">
          {factor.weightedScore}
          <span className="text-neutral-400">
            {' '}
            ({factor.rawScore} x {Math.round(factor.weight * 100)}%)
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
        <div
          className="h-full rounded-full bg-brand-red-600 animate-bar-fill"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[10px] leading-tight text-neutral-400">{factor.reason}</p>
    </div>
  );
}

export function ScoreFactors({ factorsJson }: ScoreFactorsProps) {
  let factors: ScoreFactorBreakdown | null = null;
  try {
    factors = JSON.parse(factorsJson) as ScoreFactorBreakdown;
  } catch {
    return null;
  }

  if (!factors) return null;

  return (
    <div className="space-y-3">
      {FACTOR_ORDER.map((key) => {
        const factor = factors[key];
        if (!factor) return null;
        return <FactorBar key={key} factor={factor} label={FACTOR_LABELS[key]} />;
      })}
    </div>
  );
}
