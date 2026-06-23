'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronRight, ClockIcon, Loader2, MessagesSquare, Mic } from 'lucide-react';
import { toast } from 'sonner';
import { rolePlayApi, projectsApi } from '@/lib/api/client';
import type {
  RolePlayScenario,
  RolePlayPersona,
  RolePlayDifficulty,
  RolePlaySession,
  AvatarGender,
  ConversationStartMode,
  CreateRolePlaySessionRequest,
  ProjectResponse,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ProjectCombobox } from '@/components/roleplay/project-combobox';
import { ScenarioSelect } from '@/components/roleplay/scenario-select';
import { PersonaSelect } from '@/components/roleplay/persona-select';
import { DifficultySelector } from '@/components/roleplay/difficulty-selector';
import { LanguageSelect } from '@/components/roleplay/language-select';
import {
  getRolePlayLanguageLabel,
  isEnabledLanguage,
  type EnabledRolePlayLanguageCode,
} from '@/lib/roleplay/languages';
import { AvatarSelector } from '@/components/roleplay/avatar-selector';
import { StartModeSelector } from '@/components/roleplay/start-mode-selector';
import { RolePlayConfigurationSummary } from '@/components/roleplay/roleplay-configuration-summary';

const DURATION_OPTIONS = [
  { value: 300, label: '5 minutes' },
  { value: 600, label: '10 minutes' },
  { value: 900, label: '15 minutes' },
  { value: 1200, label: '20 minutes' },
  { value: 1800, label: '30 minutes' },
];

const STEPS = [
  { n: 1, label: 'Customer Context' },
  { n: 2, label: 'Conversation Settings' },
  { n: 3, label: 'Review & Start' },
];

export default function RolePlaySetupPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [projectId, setProjectId] = useState(searchParams.get('projectId') ?? '');
  const [scenarioId, setScenarioId] = useState(searchParams.get('scenarioId') ?? '');
  const [personaId, setPersonaId] = useState(searchParams.get('personaId') ?? '');
  const [difficulty, setDifficulty] = useState<RolePlayDifficulty>(
    (searchParams.get('difficulty') as RolePlayDifficulty) ?? 'INTERMEDIATE',
  );
  const [language, setLanguage] = useState<EnabledRolePlayLanguageCode>('en-IN');
  const [avatarGender, setAvatarGender] = useState<AvatarGender>(
    (searchParams.get('avatarGender') as AvatarGender) ?? 'MALE',
  );
  const [startMode, setStartMode] = useState<ConversationStartMode>(
    (searchParams.get('startMode') as ConversationStartMode) ?? 'AI_STARTS',
  );
  const [duration, setDuration] = useState(
    Number(searchParams.get('duration') ?? '900'),
  );

  useEffect(() => {
    const lang = searchParams.get('language') ?? 'en-IN';
    if (isEnabledLanguage(lang)) {
      setLanguage(lang);
    } else {
      setLanguage('en-IN');
      if (searchParams.get('langWarning') === '1') {
        toast('Tamil is currently unavailable for new sessions — switched to English.');
      }
    }
  // only on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects', {}],
    queryFn: () => projectsApi.list({}),
  });

  const { data: scenariosData } = useQuery({
    queryKey: ['roleplay-scenarios'],
    queryFn: () => rolePlayApi.listScenarios(),
  });

  const { data: personasData } = useQuery({
    queryKey: ['roleplay-personas'],
    queryFn: () => rolePlayApi.listPersonas(),
  });

  const { data: mySessionsData } = useQuery({
    queryKey: ['roleplay-my-sessions'],
    queryFn: () => rolePlayApi.listMySessions(0, 6),
  });

  const mySessions: RolePlaySession[] =
    (mySessionsData?.data as { content?: RolePlaySession[] } | undefined)?.content ?? [];

  const createMutation = useMutation({
    mutationFn: (req: CreateRolePlaySessionRequest) => rolePlayApi.createSession(req),
    onSuccess: ({ data }) => router.push(`/roleplay/session/${data.id}`),
    onError: () => toast.error('Failed to create session. Please try again.'),
  });

  const projects: ProjectResponse[] = projectsData?.data?.content ?? [];
  const scenarios: RolePlayScenario[] = scenariosData?.data ?? [];
  const personas: RolePlayPersona[] = personasData?.data ?? [];

  const selectedProject = projects.find((p) => p.id === projectId) ?? null;
  const selectedScenario = scenarios.find((s) => s.id === scenarioId) ?? null;
  const selectedPersona = personas.find((p) => p.id === personaId) ?? null;

  const contextFilled = !!(projectId && scenarioId && personaId);
  const isValid = contextFilled;

  const currentStep = !contextFilled ? 1 : !isValid ? 2 : 3;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    createMutation.mutate({
      projectId,
      scenarioId,
      personaId,
      difficulty,
      languageCode: language,
      avatarGender,
      conversationStartMode: startMode,
      maximumDurationSeconds: duration,
    });
  }

  return (
    <div className="space-y-5">
      {/* Back navigation */}
      <button
        type="button"
        onClick={() => router.push('/dashboard')}
        className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700"
        aria-label="Back to CRM"
      >
        <ArrowLeft className="size-4" />
        Back
      </button>

      {/* Page header */}
      <header>
        <h1 className="font-display flex items-center gap-2 text-2xl font-semibold text-neutral-900">
          <MessagesSquare className="size-6 text-brand-red-600" />
          Practice Role-Play
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Simulate a real customer conversation to sharpen your sales skills.
        </p>
      </header>

      {/* Progress steps */}
      <div className="flex items-center gap-1">
        {STEPS.map((step, i) => {
          const done = currentStep > step.n;
          const active = currentStep === step.n;
          return (
            <div key={step.n} className="flex flex-1 items-center gap-1">
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                    done
                      ? 'bg-brand-red-600 text-white'
                      : active
                        ? 'bg-brand-red-100 text-brand-red-700 ring-2 ring-brand-red-200'
                        : 'bg-neutral-100 text-neutral-400',
                  )}
                >
                  {done ? <Check className="size-3" /> : step.n}
                </div>
                <span
                  className={cn(
                    'hidden text-sm font-medium sm:block',
                    active ? 'text-neutral-900' : done ? 'text-neutral-600' : 'text-neutral-400',
                  )}
                >
                  {step.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={cn('mx-1 h-px flex-1', done ? 'bg-brand-red-200' : 'bg-neutral-200')}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Main layout: form + summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_288px]">
        {/* Form card */}
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          <form onSubmit={handleSubmit}>
            {/* Section 1: Customer Context */}
            <div className="border-b border-neutral-100 px-5 py-5">
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-neutral-400">
                Customer Context
              </h2>
              <div className="space-y-4">
                <FormField label="Project" required>
                  <ProjectCombobox
                    value={projectId}
                    onChange={setProjectId}
                    projects={projects}
                    loading={projectsLoading}
                  />
                </FormField>

                <FormField label="Conversation Scenario" required>
                  <ScenarioSelect
                    value={scenarioId}
                    onChange={setScenarioId}
                    scenarios={scenarios}
                  />
                </FormField>

                <FormField label="Buyer Persona" required>
                  <PersonaSelect
                    value={personaId}
                    onChange={setPersonaId}
                    personas={personas}
                  />
                </FormField>
              </div>
            </div>

            {/* Section 2: Conversation Settings */}
            <div className="px-5 py-5">
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-neutral-400">
                Conversation Settings
              </h2>

              <div className="space-y-5">
                <FormField label="Difficulty">
                  <DifficultySelector value={difficulty} onChange={setDifficulty} />
                </FormField>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Language">
                    <LanguageSelect value={language} onChange={setLanguage} />
                  </FormField>

                  <FormField label="Session Duration">
                    <Select
                      value={String(duration)}
                      onValueChange={(v) => setDuration(Number(v ?? '900'))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DURATION_OPTIONS.map((d) => (
                          <SelectItem key={d.value} value={String(d.value)}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>

                <FormField label="AI Customer Avatar">
                  <AvatarSelector value={avatarGender} onChange={setAvatarGender} />
                </FormField>

                <FormField label="Who Starts the Conversation?">
                  <StartModeSelector value={startMode} onChange={setStartMode} />
                </FormField>
              </div>
            </div>

            {/* Sticky footer */}
            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-neutral-100 bg-white px-5 py-4">
              {!isValid ? (
                <p className="text-xs text-amber-600">
                  Select a project, scenario, and persona to continue.
                </p>
              ) : (
                <span />
              )}
              <div className="flex shrink-0 items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => router.back()}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!isValid || createMutation.isPending}
                  className="bg-brand-red-600 text-white hover:bg-brand-red-700 disabled:opacity-50"
                >
                  {createMutation.isPending ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Mic className="mr-1.5 size-4" />
                  )}
                  {createMutation.isPending ? 'Starting…' : 'Start Voice Role-Play'}
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Summary panel — desktop only */}
        <div className="hidden lg:block">
          <RolePlayConfigurationSummary
            project={selectedProject}
            scenario={selectedScenario}
            persona={selectedPersona}
            difficulty={difficulty}
            language={language}
            avatarGender={avatarGender}
            startMode={startMode}
            duration={duration}
          />
        </div>
      </div>

      {/* Recent sessions */}
      {mySessions.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
              <ClockIcon className="size-4 text-neutral-400" />
              My Recent Sessions
            </h2>
            <button
              type="button"
              onClick={() => router.push('/roleplay/history')}
              className="text-xs font-medium text-brand-red-600 hover:text-brand-red-700"
            >
              View All →
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div className="divide-y divide-neutral-100">
              {mySessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => router.push(`/roleplay/result/${s.id}`)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900">
                      {s.scenarioName}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-neutral-500">
                      {s.personaName} · {getRolePlayLanguageLabel(s.languageCode)} ·{' '}
                      {new Date(s.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: '2-digit',
                      })}
                    </div>
                  </div>
                  <Badge
                    className={cn(
                      'flex-shrink-0 border text-xs',
                      s.status === 'COMPLETED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-600',
                    )}
                  >
                    {s.status === 'COMPLETED' ? 'Completed' : s.status}
                  </Badge>
                  <ChevronRight className="size-4 flex-shrink-0 text-neutral-300" />
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-neutral-700">
        {label}
        {required && <span className="ml-0.5 text-brand-red-600">*</span>}
      </label>
      {children}
    </div>
  );
}
