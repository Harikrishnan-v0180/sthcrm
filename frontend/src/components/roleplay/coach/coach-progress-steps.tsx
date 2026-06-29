'use client';

import { Check, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = [
  { id: 1, label: 'Review Performance' },
  { id: 2, label: 'Coach Conversation' },
  { id: 3, label: 'Retry & Improve' },
  { id: 4, label: 'Compare & Learn' },
];

interface CoachProgressStepsProps {
  currentStep: number;
  completedSteps: Set<number>;
  /** Steps the user may navigate to (unlocked but not yet active). */
  unlockedSteps?: Set<number>;
  onStepClick?: (step: number) => void;
}

export function CoachProgressSteps({
  currentStep,
  completedSteps,
  unlockedSteps,
  onStepClick,
}: CoachProgressStepsProps) {
  return (
    <nav aria-label="Coaching steps" className="flex items-center gap-0">
      {STEPS.map((step, idx) => {
        const isDone = completedSteps.has(step.id);
        const isActive = currentStep === step.id;
        const isAvailable = !isDone && !isActive && (unlockedSteps?.has(step.id) ?? false);
        const isLocked = !isDone && !isActive && !isAvailable;
        const isClickable = (isDone || isAvailable) && !!onStepClick;

        return (
          <div key={step.id} className="flex items-center">
            <button
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick(step.id)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Step ${step.id}: ${step.label}${isDone ? ' (completed)' : isActive ? ' (current)' : isLocked ? ' (locked)' : ''}`}
              className={cn(
                'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500',
                isActive && 'bg-violet-600 text-white shadow-sm',
                isDone && !isActive && 'cursor-pointer bg-violet-50 text-violet-700 hover:bg-violet-100',
                isAvailable && 'cursor-pointer border border-violet-200 bg-white text-violet-600 hover:bg-violet-50',
                isLocked && 'cursor-default bg-neutral-100 text-neutral-400',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                  isActive && 'bg-white/20 text-white',
                  isDone && !isActive && 'bg-violet-200 text-violet-700',
                  isAvailable && 'bg-violet-100 text-violet-600',
                  isLocked && 'bg-neutral-200 text-neutral-400',
                )}
                aria-hidden="true"
              >
                {isDone && !isActive ? (
                  <Check className="size-3" />
                ) : isLocked ? (
                  <Lock className="size-2.5" />
                ) : (
                  step.id
                )}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </button>

            {idx < STEPS.length - 1 && (
              <div
                aria-hidden="true"
                className={cn(
                  'mx-1 h-px w-6 transition-colors',
                  completedSteps.has(step.id) ? 'bg-violet-300' : 'bg-neutral-200',
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
