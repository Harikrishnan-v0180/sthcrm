'use client';

import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BuilderSkillScore, BuilderRunStatus } from '@/lib/api/types';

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

interface Props {
  status: BuilderRunStatus | null;
  skillScores: BuilderSkillScore[];
  overallScore: number;
  confidence: number;
  processedSources: number;
}

export function PerformanceCheckPanel({ status, skillScores, overallScore, confidence, processedSources }: Props) {
  const isAnalysing = status === 'ANALYSING';
  const hasSources = skillScores.length > 0;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white shadow-sm">
      <div className="border-b border-neutral-100 px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-neutral-800">Initial Skill Check</p>
            <p className="text-xs text-neutral-400">
              {isAnalysing ? 'Analysis in progress…' : `${processedSources} source${processedSources !== 1 ? 's' : ''} processed`}
            </p>
          </div>
          {isAnalysing && <Loader2 className="size-4 animate-spin text-violet-500" />}
          {!isAnalysing && hasSources && (
            <div className="text-right">
              <p className="text-lg font-bold text-neutral-800">{Math.round(overallScore)}</p>
              <p className="text-[10px] text-neutral-400">Overall / 100</p>
            </div>
          )}
        </div>
        {hasSources && (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
              <span>Analysis confidence</span>
              <span>{Math.round(confidence * 100)}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <div
                className={cn('h-full rounded-full transition-all',
                  confidence >= 0.7 ? 'bg-emerald-500' : confidence >= 0.4 ? 'bg-amber-500' : 'bg-red-400')}
                style={{ width: `${Math.round(confidence * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {isAnalysing && !hasSources && (
        <div className="flex flex-col items-center justify-center gap-3 py-10">
          <Loader2 className="size-8 animate-spin text-violet-400" />
          <p className="text-sm text-neutral-500">Analysing your recent sessions…</p>
        </div>
      )}

      {hasSources && (
        <div className="divide-y divide-neutral-50">
          {skillScores.map(ss => {
            const pct = Math.round(ss.score);
            const label = SKILL_LABELS[ss.skillCategory] ?? ss.skillCategory;
            const color = pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-400';
            const textColor = pct >= 70 ? 'text-emerald-600' : pct >= 50 ? 'text-amber-600' : 'text-red-600';
            return (
              <div key={ss.skillCategory} className="flex items-center gap-3 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="truncate text-xs font-medium text-neutral-700">{label}</span>
                    <span className={cn('ml-2 shrink-0 text-xs font-bold', textColor)}>{pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                    <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="shrink-0">
                  {ss.sourceCount > 0
                    ? <CheckCircle2 className="size-3.5 text-emerald-400" />
                    : <AlertCircle className="size-3.5 text-neutral-300" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
