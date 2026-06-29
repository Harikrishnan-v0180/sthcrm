'use client';

import { Sparkles, Target, Clock, Layers, Globe, User, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { BuilderRecommendation } from '@/lib/api/types';

const DIFF_CONFIG = {
  BEGINNER:     { label: 'Beginner',     bg: 'bg-emerald-50', text: 'text-emerald-700' },
  INTERMEDIATE: { label: 'Intermediate', bg: 'bg-blue-50',    text: 'text-blue-700' },
  ADVANCED:     { label: 'Advanced',     bg: 'bg-violet-50',  text: 'text-violet-700' },
  EXPERT:       { label: 'Expert',       bg: 'bg-red-50',     text: 'text-red-700' },
};

const SKILL_LABELS: Record<string, string> = {
  OPENING: 'Opening', QUALIFICATION: 'Qualification', LISTENING: 'Listening',
  PROJECT_KNOWLEDGE: 'Project Knowledge', OBJECTION_HANDLING: 'Objection Handling',
  COMMUNICATION: 'Communication', COMPLIANCE: 'Compliance', FOLLOW_UP: 'Follow-Up',
};

interface Props {
  recommendation: BuilderRecommendation;
  isCreating: boolean;
  isCreated: boolean;
  onCustomise: () => void;
  onCreateSession: () => void;
  onCreateAndStart: () => void;
}

export function GeneratedSessionCard({
  recommendation: rec,
  isCreating,
  isCreated,
  onCustomise,
  onCreateSession,
  onCreateAndStart,
}: Props) {
  const diff = DIFF_CONFIG[rec.difficulty] ?? DIFF_CONFIG.INTERMEDIATE;
  const durationMin = Math.round(rec.durationSeconds / 60);

  const row = (icon: React.ReactNode, label: string, value: string) => (
    <div className="flex items-center gap-3 py-2">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-neutral-50">{icon}</div>
      <div className="flex flex-1 items-center justify-between gap-2">
        <span className="text-xs text-neutral-400">{label}</span>
        <span className="text-xs font-semibold text-neutral-800 text-right">{value}</span>
      </div>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-50 to-violet-100/40 px-5 py-4">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-violet-500" />
          <p className="text-sm font-semibold text-violet-800">Auto-Generated Practice Session</p>
        </div>
        <p className="mt-0.5 text-xs text-neutral-500">AI has created the best session for your improvement</p>
      </div>

      {/* Details */}
      <div className="divide-y divide-neutral-50 px-5">
        {row(<Layers className="size-3.5 text-neutral-400" />, 'Scenario', rec.scenarioName ?? '—')}
        {row(<User className="size-3.5 text-neutral-400" />, 'Persona', rec.personaName ?? '—')}
        {row(
          <div className={cn('rounded px-1 py-0.5 text-[9px] font-bold', diff.bg, diff.text)}>{diff.label[0]}</div>,
          'Difficulty',
          diff.label
        )}
        {row(<Target className="size-3.5 text-neutral-400" />, 'Target Score', `${rec.targetScore}/100`)}
        {row(<Clock className="size-3.5 text-neutral-400" />, 'Duration', `${durationMin} minutes`)}
        {row(<Globe className="size-3.5 text-neutral-400" />, 'Language',
          rec.languageCode === 'hi-IN' ? 'Hindi' : rec.languageCode === 'te-IN' ? 'Telugu' : 'English')}
        {row(<Zap className="size-3.5 text-neutral-400" />, 'Start Mode',
          rec.conversationStartMode === 'AI_STARTS' ? 'AI Starts' : 'You Start')}
      </div>

      {/* Focus areas */}
      {rec.focusAreas.length > 0 && (
        <div className="border-t border-neutral-50 px-5 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Focus Areas</p>
          <div className="flex flex-wrap gap-1.5">
            {rec.focusAreas.map(fa => (
              <span key={fa} className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                {SKILL_LABELS[fa] ?? fa}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="border-t border-neutral-100 px-5 py-4">
        <div className="flex gap-2 mb-2">
          <Button size="sm" variant="outline" onClick={onCustomise} className="flex-1">
            Customize
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onCreateSession}
            disabled={isCreating || isCreated}
            className="flex-1"
          >
            {isCreating ? 'Creating…' : isCreated ? 'Created ✓' : 'Create Session'}
          </Button>
        </div>
        <Button
          size="sm"
          onClick={onCreateAndStart}
          disabled={isCreating}
          className="w-full bg-violet-600 text-white hover:bg-violet-700"
        >
          <Zap className="mr-1.5 size-4" />
          {isCreating ? 'Creating…' : 'Create & Start My Role-Play'}
        </Button>
      </div>
    </div>
  );
}
