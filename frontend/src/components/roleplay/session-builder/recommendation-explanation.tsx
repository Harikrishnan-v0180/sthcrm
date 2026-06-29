'use client';

import { Lightbulb, TrendingDown } from 'lucide-react';
import type { BuilderEvidence } from '@/lib/api/types';

interface Props {
  reasoning: string;
  evidence: BuilderEvidence[];
}



export function RecommendationExplanation({ reasoning, evidence }: Props) {
  if (!reasoning && evidence.length === 0) return null;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white shadow-sm">
      <div className="border-b border-neutral-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="size-4 text-violet-500" />
          <p className="text-sm font-semibold text-neutral-800">Why This Session?</p>
        </div>
        <p className="mt-0.5 text-xs text-neutral-400">Evidence-based recommendations</p>
      </div>

      {reasoning && (
        <div className="border-b border-neutral-50 px-5 py-4">
          <p className="text-xs leading-relaxed text-neutral-600">{reasoning}</p>
        </div>
      )}

      {evidence.length > 0 && (
        <div className="divide-y divide-neutral-50">
          {evidence.map((ev, i) => (
            <div key={i} className="flex items-start gap-3 px-5 py-3.5">
              <span className="mt-0.5 text-base shrink-0">📌</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-neutral-800">{ev.title}</p>
                <p className="mt-0.5 text-xs text-neutral-500">{ev.evidenceSummary}</p>
                {ev.impact && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5">
                    <TrendingDown className="size-2.5 text-violet-500" />
                    <span className="text-[10px] font-semibold text-violet-700">{ev.impact}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
