'use client';

import { CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  RolePlayDifficulty,
  AvatarGender,
  ConversationStartMode,
  RolePlayScenario,
  RolePlayPersona,
  ProjectResponse,
} from '@/lib/api/types';

const DIFFICULTY_LABELS: Record<RolePlayDifficulty, string> = {
  BEGINNER: 'Beginner (1/5)',
  INTERMEDIATE: 'Intermediate (2/5)',
  ADVANCED: 'Advanced (3/5)',
  EXPERT: 'Expert (4/5)',
};

const LANGUAGE_LABELS: Record<string, string> = {
  'en-IN': 'English',
  'hi-IN': 'Hindi',
  'te-IN': 'Telugu',
  'ta-IN': 'Tamil',
};

const DURATION_LABELS: Record<number, string> = {
  300: '5 minutes',
  600: '10 minutes',
  900: '15 minutes',
  1200: '20 minutes',
  1800: '30 minutes',
};

interface RolePlayConfigurationSummaryProps {
  project: ProjectResponse | null;
  scenario: RolePlayScenario | null;
  persona: RolePlayPersona | null;
  difficulty: RolePlayDifficulty;
  language: string;
  avatarGender: AvatarGender;
  startMode: ConversationStartMode;
  duration: number;
}

interface SummaryRowProps {
  label: string;
  value: string | null;
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex items-start justify-between gap-2 py-2">
      <span className="shrink-0 text-xs text-neutral-500">{label}</span>
      <span
        className={cn(
          'text-right text-xs font-medium',
          value ? 'text-neutral-800' : 'text-neutral-300',
        )}
      >
        {value ?? '—'}
      </span>
    </div>
  );
}

export function RolePlayConfigurationSummary({
  project,
  scenario,
  persona,
  difficulty,
  language,
  avatarGender,
  startMode,
  duration,
}: RolePlayConfigurationSummaryProps) {
  const filled = [project, scenario, persona].filter(Boolean).length;
  const isComplete = filled === 3;

  return (
    <div className="sticky top-4 rounded-xl border border-neutral-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Configuration
        </span>
        {isComplete && (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
            <CheckCircle className="size-3.5" />
            Ready
          </span>
        )}
      </div>

      {/* Readiness bar */}
      <div className="px-4 pt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
          <span>Setup progress</span>
          <span>{Math.round(((filled + 3) / 6) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
          <div
            className="h-full rounded-full bg-brand-red-500 transition-all duration-500"
            style={{ width: `${Math.round(((filled + 3) / 6) * 100)}%` }}
          />
        </div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-neutral-100 px-4 py-1">
        <SummaryRow label="Project" value={project?.name ?? null} />
        <SummaryRow label="Scenario" value={scenario?.name ?? null} />
        <SummaryRow label="Persona" value={persona?.name ?? null} />
        <SummaryRow label="Difficulty" value={DIFFICULTY_LABELS[difficulty]} />
        <SummaryRow label="Language" value={LANGUAGE_LABELS[language] ?? language} />
        <SummaryRow
          label="Avatar"
          value={avatarGender === 'MALE' ? 'Male AI Customer' : 'Female AI Customer'}
        />
        <SummaryRow
          label="Mode"
          value={startMode === 'AI_STARTS' ? 'AI Starts' : 'You Start'}
        />
        <SummaryRow label="Duration" value={DURATION_LABELS[duration] ?? `${Math.round(duration / 60)} min`} />
      </div>

      {/* Footer hint */}
      <div className="px-4 pb-4 pt-2">
        {isComplete ? (
          <p className="text-[11px] leading-relaxed text-emerald-600">
            All required fields are set. Press <strong>Start Voice Role-Play</strong> when ready.
          </p>
        ) : (
          <p className="text-[11px] leading-relaxed text-neutral-400">
            Select a project, scenario, and persona to enable the start button.
          </p>
        )}
      </div>
    </div>
  );
}
