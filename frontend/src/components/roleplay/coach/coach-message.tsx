'use client';

import { Volume2, Bot, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DebriefTurnItem } from '@/lib/api/types';

interface CoachMessageProps {
  turn: DebriefTurnItem;
  onReplay?: (text: string) => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const INTENT_LABELS: Record<string, { label: string; className: string }> = {
  REFLECTION_QUESTION:         { label: 'Reflection',      className: 'bg-violet-50 text-violet-700' },
  MISTAKE_EXPLANATION:         { label: 'Analysis',        className: 'bg-amber-50 text-amber-700' },
  SCORE_EXPLANATION:           { label: 'Score Review',    className: 'bg-amber-50 text-amber-700' },
  COACHING_GUIDANCE:           { label: 'Guidance',        className: 'bg-emerald-50 text-emerald-700' },
  RETRY_PROMPT:                { label: 'Retry Prep',      className: 'bg-blue-50 text-blue-700' },
  RETRY_FEEDBACK:              { label: 'Feedback',        className: 'bg-blue-50 text-blue-700' },
  IMPROVEMENT_SUMMARY:         { label: 'Summary',         className: 'bg-emerald-50 text-emerald-700' },
  NEXT_TRAINING_RECOMMENDATION:{ label: 'Next Steps',      className: 'bg-sky-50 text-sky-700' },
};

export function CoachMessage({ turn, onReplay }: CoachMessageProps) {
  const isCoach = turn.speaker === 'COACH';
  const intentMeta = isCoach && turn.coachIntent ? INTENT_LABELS[turn.coachIntent] ?? null : null;

  return (
    <div className={cn('flex gap-3', isCoach ? 'justify-start' : 'justify-end')}>
      {isCoach && (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
          <Bot className="size-4" />
        </div>
      )}

      <div className={cn('max-w-[75%] space-y-1', isCoach ? '' : 'items-end')}>
        <div className={cn(
          'flex items-center gap-2 text-xs text-neutral-400',
          isCoach ? 'justify-start' : 'justify-end'
        )}>
          <span className="font-medium">{isCoach ? 'AI Coach' : 'You'}</span>
          {intentMeta && (
            <span className={cn(
              'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
              intentMeta.className
            )}>
              {intentMeta.label}
            </span>
          )}
          <span>{formatTime(turn.createdAt)}</span>
        </div>

        <div className={cn(
          'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
          isCoach
            ? 'rounded-tl-sm bg-white shadow-sm ring-1 ring-neutral-100 text-neutral-800'
            : 'rounded-tr-sm bg-violet-600 text-white'
        )}>
          {turn.text}
        </div>

        {isCoach && onReplay && (
          <button
            type="button"
            onClick={() => onReplay(turn.text)}
            className="flex items-center gap-1 text-[11px] text-neutral-400 hover:text-violet-600 transition-colors"
            aria-label="Replay coach message"
          >
            <Volume2 className="size-3" />
            Replay
          </button>
        )}
      </div>

      {!isCoach && (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white">
          <User className="size-4" />
        </div>
      )}
    </div>
  );
}
