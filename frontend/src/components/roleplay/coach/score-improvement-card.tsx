'use client';

import { TrendingUp, RotateCcw, CheckSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RetryAttempt } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface ScoreImprovementCardProps {
  retry: RetryAttempt;
  onTryAnother: () => void;
  onComplete: () => void;
  hasMoreWeakTurns: boolean;
  isCompleting?: boolean;
}

export function ScoreImprovementCard({
  retry,
  onTryAnother,
  onComplete,
  hasMoreWeakTurns,
  isCompleting,
}: ScoreImprovementCardProps) {
  const positive = retry.improvement > 0;

  return (
    <div className={cn(
      'rounded-2xl border p-4 shadow-sm',
      positive ? 'border-emerald-100 bg-emerald-50' : 'border-neutral-100 bg-neutral-50'
    )}>
      <div className="mb-3 flex items-center gap-2">
        <TrendingUp className={cn('size-4', positive ? 'text-emerald-600' : 'text-neutral-400')} />
        <p className={cn('text-xs font-semibold uppercase tracking-wide', positive ? 'text-emerald-700' : 'text-neutral-500')}>
          Score Improvement
        </p>
      </div>

      <div className="mb-4 flex items-end gap-2">
        <span className="text-3xl font-black text-neutral-700">{retry.originalScore}</span>
        <span className="mb-0.5 text-lg text-neutral-300">→</span>
        <span className={cn('text-3xl font-black', positive ? 'text-emerald-600' : 'text-neutral-700')}>
          {retry.newScore}
        </span>
        <span className={cn(
          'mb-1 ml-1 rounded-full px-2 py-0.5 text-sm font-bold',
          positive ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-500'
        )}>
          {positive ? '+' : ''}{retry.improvement}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {hasMoreWeakTurns && (
          <Button
            size="sm"
            variant="outline"
            onClick={onTryAnother}
            className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Try Another Turn
          </Button>
        )}
        <Button
          size="sm"
          onClick={onComplete}
          disabled={isCompleting}
          className="bg-violet-600 text-white hover:bg-violet-700"
        >
          <CheckSquare className="mr-1.5 size-3.5" />
          {isCompleting ? 'Completing…' : 'Complete Coaching'}
        </Button>
      </div>
    </div>
  );
}
