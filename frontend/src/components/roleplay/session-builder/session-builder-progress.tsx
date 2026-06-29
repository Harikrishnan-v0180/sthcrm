'use client';

import { Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BuilderRunStatus } from '@/lib/api/types';

const STEPS = [
  { id: 1, label: 'Performance Check', sub: 'Analyse recent performance' },
  { id: 2, label: 'Weakness Detection', sub: 'Identify improvement areas' },
  { id: 3, label: 'Session Creation', sub: 'Build best practice session' },
  { id: 4, label: 'Start Practice', sub: 'Begin role-play session' },
];

function statusToStep(status: BuilderRunStatus | null): number {
  if (!status) return 0;
  switch (status) {
    case 'ANALYSING': return 1;
    case 'SESSION_READY': return 3;
    case 'CREATING_SESSION': return 3;
    case 'SESSION_CREATED': return 4;
    default: return 0;
  }
}

interface Props {
  status: BuilderRunStatus | null;
}

export function SessionBuilderProgress({ status }: Props) {
  const currentStep = statusToStep(status);
  const isAnalysing = status === 'ANALYSING';

  return (
    <div className="flex items-center gap-0">
      {STEPS.map((step, idx) => {
        const done = currentStep > step.id;
        const active = currentStep === step.id;
        const isLast = idx === STEPS.length - 1;

        return (
          <div key={step.id} className="flex flex-1 items-center">
            <div className="flex min-w-0 flex-col items-center gap-1.5">
              <div className={cn(
                'flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all',
                done  ? 'border-emerald-500 bg-emerald-500 text-white' :
                active ? 'border-violet-600 bg-violet-600 text-white' :
                         'border-neutral-200 bg-white text-neutral-400'
              )}>
                {done ? <Check className="size-4" /> :
                 active && isAnalysing && step.id <= 2 ? <Loader2 className="size-3.5 animate-spin" /> :
                 step.id}
              </div>
              <div className="hidden text-center sm:block">
                <p className={cn('text-xs font-medium',
                  done || active ? 'text-neutral-800' : 'text-neutral-400')}>{step.label}</p>
                <p className="text-[10px] text-neutral-400">{step.sub}</p>
              </div>
            </div>
            {!isLast && (
              <div className={cn(
                'mx-1 h-0.5 flex-1 transition-colors',
                done ? 'bg-emerald-400' : 'bg-neutral-200'
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}
