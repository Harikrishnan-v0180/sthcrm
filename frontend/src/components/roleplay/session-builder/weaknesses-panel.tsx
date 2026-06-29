'use client';

import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { BuilderWeakness } from '@/lib/api/types';

const SKILL_LABELS: Record<string, string> = {
  OPENING: 'Opening & Professionalism',
  QUALIFICATION: 'Lead Qualification',
  LISTENING: 'Active Listening',
  PROJECT_KNOWLEDGE: 'Project Knowledge',
  OBJECTION_HANDLING: 'Objection Handling',
  COMMUNICATION: 'Communication Clarity',
  COMPLIANCE: 'Compliance & Accuracy',
  FOLLOW_UP: 'Closing & Follow-Up',
  VALUE_EXPLANATION: 'Value Explanation',
  SITE_VISIT_CLOSING: 'Site Visit Closing',
  COMPETITOR_COMPARISON: 'Competitor Comparison',
  NEGOTIATION: 'Negotiation',
};

const PRIORITY_CONFIG = {
  CRITICAL: { bg: 'bg-red-50',     text: 'text-red-700',    bar: 'bg-red-500',    badge: 'bg-red-100 text-red-700' },
  HIGH:     { bg: 'bg-orange-50',  text: 'text-orange-700', bar: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700' },
  MEDIUM:   { bg: 'bg-amber-50',   text: 'text-amber-700',  bar: 'bg-amber-500',  badge: 'bg-amber-100 text-amber-700' },
  LOW:      { bg: 'bg-neutral-50', text: 'text-neutral-600', bar: 'bg-neutral-400', badge: 'bg-neutral-100 text-neutral-600' },
};

interface Props {
  weaknesses: BuilderWeakness[];
}

export function WeaknessesPanel({ weaknesses }: Props) {
  if (weaknesses.length === 0) return null;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white shadow-sm">
      <div className="border-b border-neutral-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-500" />
          <p className="text-sm font-semibold text-neutral-800">Detected Weaknesses</p>
        </div>
        <p className="mt-0.5 text-xs text-neutral-400">Top skill gaps identified from your sessions</p>
      </div>

      <div className="divide-y divide-neutral-50">
        {weaknesses.map(w => {
          const cfg = PRIORITY_CONFIG[w.priority] ?? PRIORITY_CONFIG.LOW;
          const pct = Math.round(w.skillScore);
          const label = SKILL_LABELS[w.skillCategory] ?? w.skillCategory;
          return (
            <div key={w.skillCategory} className="px-5 py-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-800 truncate">{label}</p>
                </div>
                <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', cfg.badge)}>
                  {w.priority}
                </span>
              </div>

              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
                  <span>Current score</span>
                  <span className={cn('font-bold', cfg.text)}>{pct}/100</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                  <div className={cn('h-full rounded-full transition-all', cfg.bar)} style={{ width: `${pct}%` }} />
                </div>
              </div>

              {w.evidence.length > 0 && (
                <div>
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Evidence</p>
                  <ul className="space-y-0.5">
                    {w.evidence.slice(0, 3).map((ev, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-neutral-600">
                        <span className="mt-0.5 shrink-0 text-amber-400">•</span>
                        {ev}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
