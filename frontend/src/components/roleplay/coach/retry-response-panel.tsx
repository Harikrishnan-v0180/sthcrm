'use client';

import { RefreshCw, Mic, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CoachDebriefState, WeakTurnItem } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface RetryResponsePanelProps {
  debriefState: CoachDebriefState;
  selectedWeakTurn: WeakTurnItem | null;
  isListening: boolean;
  onStartRetry: () => void;
  textInput: string;
  partialTranscript: string;
  onTextChange: (text: string) => void;
  onSubmitRetry: (text: string) => void;
}

export function RetryResponsePanel({
  debriefState,
  selectedWeakTurn,
  isListening,
  onStartRetry,
  textInput,
  partialTranscript,
  onTextChange,
  onSubmitRetry,
}: RetryResponsePanelProps) {
  if (!selectedWeakTurn) return null;
  if (!['RETRY_READY', 'RETRY_LISTENING', 'SCORING_RETRY', 'COMPARISON_READY'].includes(debriefState)) {
    return null;
  }

  const isScoring = debriefState === 'SCORING_RETRY';
  const isDone = debriefState === 'COMPARISON_READY';

  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <RefreshCw className="size-4 text-violet-500" />
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
          Retry This Turn
        </p>
      </div>

      {/* Customer question reminder */}
      <div className="mb-3 rounded-xl bg-neutral-50 px-3 py-2">
        <p className="mb-1 text-[10px] font-medium text-neutral-400">Customer said:</p>
        <p className="text-xs italic text-neutral-700">"{selectedWeakTurn.customerQuestion}"</p>
      </div>

      {isListening && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2">
          <Mic className="size-4 animate-pulse text-emerald-600" />
          <div>
            <p className="text-xs font-medium text-emerald-700">Speaking…</p>
            {partialTranscript && (
              <p className="text-xs italic text-emerald-600">{partialTranscript}</p>
            )}
          </div>
        </div>
      )}

      {isScoring && (
        <div className="flex items-center gap-2 py-2 text-xs text-neutral-500">
          <Loader2 className="size-4 animate-spin" />
          Scoring your improved response…
        </div>
      )}

      {isDone && (
        <p className="text-xs text-emerald-600 font-medium">
          ✓ Retry scored — see comparison below
        </p>
      )}

      {/* Text input fallback */}
      {!isDone && !isScoring && (
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            placeholder="Or type your improved response…"
            value={textInput}
            onChange={e => onTextChange(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && textInput.trim() && onSubmitRetry(textInput.trim())}
            className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-xs outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
          <Button
            size="sm"
            disabled={!textInput.trim() || isListening || isScoring}
            onClick={() => onSubmitRetry(textInput.trim())}
            className="shrink-0 bg-violet-600 text-white hover:bg-violet-700"
          >
            Submit
          </Button>
        </div>
      )}
    </div>
  );
}
