'use client';

import { AlertTriangle, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { WeakTurnItem } from '@/lib/api/types';

const CAT_LABELS: Record<string, string> = {
  OPENING_AND_PROFESSIONALISM: 'Opening',
  LEAD_QUALIFICATION: 'Qualification',
  ACTIVE_LISTENING: 'Listening',
  PROJECT_KNOWLEDGE: 'Project Knowledge',
  OBJECTION_HANDLING: 'Objection Handling',
  COMMUNICATION_CLARITY: 'Communication',
  COMPLIANCE_AND_ACCURACY: 'Compliance',
  CLOSING_AND_NEXT_ACTION: 'Closing',
};

interface WeakTurnPanelProps {
  weakTurns: WeakTurnItem[];
  selectedWeakTurn: WeakTurnItem | null;
  onSelectTurn?: (turn: WeakTurnItem) => void;
}

export function WeakTurnPanel({ weakTurns, selectedWeakTurn, onSelectTurn }: WeakTurnPanelProps) {
  const [expanded, setExpanded] = useState(true);

  if (!selectedWeakTurn) return null;

  // maximumScore=0 means scoring data is absent (evaluation didn't complete)
  const hasScoreData = selectedWeakTurn.maximumScore > 0;
  const pct = hasScoreData ? selectedWeakTurn.scorePercent : 0;
  const scoreColor = !hasScoreData ? 'text-neutral-400' : pct >= 70 ? 'text-emerald-600' : pct >= 50 ? 'text-amber-600' : 'text-red-600';
  const barColor = !hasScoreData ? 'bg-neutral-200' : pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="flex w-full items-center justify-between px-4 py-3"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-500" />
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
            Selected Weak Turn
          </span>
          {selectedWeakTurn.category && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
              {CAT_LABELS[selectedWeakTurn.category] ?? selectedWeakTurn.category}
            </span>
          )}
        </div>
        <ChevronDown className={cn('size-4 text-neutral-400 transition-transform', expanded && 'rotate-180')} />
      </button>

      {expanded && (
        <div className="space-y-3 px-4 pb-4">
          {/* Score bar */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs text-neutral-400">Original Score</span>
              {hasScoreData ? (
                <span className={cn('text-sm font-bold', scoreColor)}>
                  {selectedWeakTurn.originalScore}/{selectedWeakTurn.maximumScore}
                  <span className="ml-1 text-xs font-normal text-neutral-400">({pct}%)</span>
                </span>
              ) : (
                <span className="text-xs text-neutral-400">Score unavailable</span>
              )}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* Customer question */}
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Customer said</p>
            <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-700 italic leading-relaxed">
              "{selectedWeakTurn.customerQuestion}"
            </p>
          </div>

          {/* Employee response */}
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">You responded</p>
            <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-700 leading-relaxed">
              "{selectedWeakTurn.employeeResponse}"
            </p>
          </div>

          {/* Issues */}
          {selectedWeakTurn.issues.length > 0 && (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-red-400">Issues Identified</p>
              <ul className="space-y-0.5">
                {selectedWeakTurn.issues.slice(0, 4).map((issue, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-neutral-600">
                    <span className="mt-0.5 text-red-400">•</span>
                    {issue.replace(/^\[Compliance\] /, '')}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Other weak turns */}
          {weakTurns.length > 1 && onSelectTurn && (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Other Weak Turns</p>
              <div className="flex flex-wrap gap-1.5">
                {weakTurns.filter(t => t.turnId !== selectedWeakTurn.turnId).slice(0, 3).map(t => (
                  <button
                    key={t.turnId}
                    type="button"
                    onClick={() => onSelectTurn(t)}
                    className="rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] text-neutral-500 hover:border-violet-300 hover:text-violet-600 transition-colors"
                  >
                    Turn {t.turnSequence} ({t.scorePercent}%)
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
