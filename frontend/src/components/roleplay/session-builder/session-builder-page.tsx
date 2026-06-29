'use client';

import { useState, useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Sparkles, RefreshCw, User, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/lib/store/auth-store';
import { sessionBuilderApi } from '@/lib/api/client';
import type { BuilderRunResponse, BuilderCustomiseRequest } from '@/lib/api/types';

import { SessionBuilderProgress } from './session-builder-progress';
import { PerformanceCheckPanel } from './performance-check-panel';
import { WeaknessesPanel } from './weaknesses-panel';
import { GeneratedSessionCard } from './generated-session-card';
import { RecommendationExplanation } from './recommendation-explanation';
import { SessionPreview } from './session-preview';
import { CustomizeSessionDrawer } from './customize-session-drawer';
import { BuilderErrorState } from './builder-error-state';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN:    'Super Admin',
  SALES_HEAD:     'Sales Head',
  SALES_MANAGER:  'Sales Manager',
  TEAM_LEAD:      'Team Lead',
  SALES_EXECUTIVE:'Sales Executive',
  CP_MANAGER:     'CP Manager',
  TELE_CALLER:    'Tele Caller',
  AUDITOR:        'Auditor',
};

export function SessionBuilderPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [builderRunId, setBuilderRunId] = useState<string | null>(null);
  const [customiseOpen, setCustomiseOpen] = useState(false);
  const [analyseError, setAnalyseError] = useState<string | null>(null);

  // Poll while ANALYSING
  const { data: builderRunRaw, refetch } = useQuery({
    queryKey: ['builder-run-me', builderRunId],
    queryFn: () => sessionBuilderApi.getBuilderRun(builderRunId!),
    enabled: !!builderRunId,
    refetchInterval: (query) => {
      const run = (query.state.data as { data?: BuilderRunResponse } | undefined)?.data;
      return run?.status === 'ANALYSING' ? 2000 : false;
    },
  });

  const builderRun: BuilderRunResponse | undefined =
    (builderRunRaw as { data?: BuilderRunResponse } | undefined)?.data;

  const analyseMutation = useMutation({
    mutationFn: () =>
      sessionBuilderApi.analyseMe({
        idempotencyKey: `me-${user?.id ?? 'u'}-${Date.now()}`,
      }),
    onSuccess: (res) => {
      const run = (res as { data?: BuilderRunResponse }).data;
      if (run?.builderRunId) {
        setBuilderRunId(String(run.builderRunId));
      }
      setAnalyseError(null);
    },
    onError: (err: Error) => {
      setAnalyseError(err.message ?? 'Analysis failed. Please try again.');
    },
  });

  const customiseMutation = useMutation({
    mutationFn: (req: BuilderCustomiseRequest) =>
      sessionBuilderApi.customise(builderRunId!, req),
    onSuccess: () => {
      setCustomiseOpen(false);
      refetch();
    },
  });

  const createSessionMutation = useMutation({
    mutationFn: () => sessionBuilderApi.createSession(builderRunId!),
    onSuccess: () => refetch(),
  });

  const createAndStartMutation = useMutation({
    mutationFn: () => sessionBuilderApi.createSession(builderRunId!),
    onSuccess: (res) => {
      const session = (res as { data?: { id: string } }).data;
      if (session?.id) {
        router.push(`/roleplay/session/${session.id}`);
      }
    },
  });

  const handleReset = useCallback(() => {
    setBuilderRunId(null);
    setAnalyseError(null);
  }, []);

  const handleStartAnalysis = useCallback(() => {
    setAnalyseError(null);
    analyseMutation.mutate();
  }, [analyseMutation]);

  const status = builderRun?.status ?? null;
  const isSessionReady = status === 'SESSION_READY' || status === 'CREATING_SESSION' || status === 'SESSION_CREATED';
  const isSessionCreated = status === 'SESSION_CREATED';
  const isCreating = createSessionMutation.isPending || createAndStartMutation.isPending;

  const roleLabel = user ? (ROLE_LABELS[user.role] ?? user.role) : '';

  return (
    <div className="flex flex-col gap-5">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-base font-bold text-neutral-900">Personalised Session Builder</h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            AI analyses your performance and creates the best practice session for your skill gaps.
          </p>
        </div>
        {builderRunId && (
          <Button
            size="sm"
            variant="ghost"
            onClick={handleReset}
            className="shrink-0 text-xs text-neutral-400 hover:text-neutral-600"
          >
            <RefreshCw className="mr-1.5 size-3.5" />
            Start Over
          </Button>
        )}
      </div>

      {/* Personal identity card — always shown, read-only */}
      {user && (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-100 bg-white px-4 py-3 shadow-sm">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-50">
            <User className="size-4 text-violet-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-neutral-800">{user.fullName}</p>
            <p className="text-xs text-neutral-400">{roleLabel}</p>
          </div>
          {!builderRunId && (
            <span className="shrink-0 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-600">
              You
            </span>
          )}
        </div>
      )}

      {/* Start state */}
      {!builderRunId && !analyseError && (
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-neutral-100 bg-white py-12 shadow-sm">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-violet-50">
              <Sparkles className="size-7 text-violet-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-neutral-800">Ready to Analyse</p>
              <p className="mt-1 max-w-xs text-xs text-neutral-400">
                We will analyse your recent performance and create the most relevant practice session
                for your current skill gaps.
              </p>
            </div>
          </div>

          <div className="w-full max-w-md px-4">
            <SessionBuilderProgress status={null} />
          </div>

          <Button
            onClick={handleStartAnalysis}
            disabled={analyseMutation.isPending || !user}
            className="bg-violet-600 text-white hover:bg-violet-700"
          >
            <Sparkles className="mr-2 size-4" />
            {analyseMutation.isPending ? 'Starting…' : 'Analyse My Performance'}
          </Button>
        </div>
      )}

      {/* Error state */}
      {analyseError && (
        <BuilderErrorState message={analyseError} onRetry={handleStartAnalysis} />
      )}

      {/* Active state — progress + panels */}
      {builderRunId && (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-neutral-100 bg-white px-5 py-4 shadow-sm">
            <SessionBuilderProgress status={status} />
          </div>

          {builderRun?.analysis && (
            <PerformanceCheckPanel
              status={status}
              skillScores={builderRun.analysis.skillScores}
              overallScore={builderRun.analysis.overallPerformanceScore}
              confidence={builderRun.analysis.confidence}
              processedSources={builderRun.analysis.processedSources}
            />
          )}

          {isSessionReady && builderRun?.weaknesses && builderRun.weaknesses.length > 0 && (
            <WeaknessesPanel weaknesses={builderRun.weaknesses} />
          )}

          {isSessionReady && builderRun?.recommendation && (
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              <div className="flex flex-col gap-4 lg:w-72 lg:shrink-0">
                <GeneratedSessionCard
                  recommendation={builderRun.recommendation}
                  isCreating={isCreating}
                  isCreated={isSessionCreated}
                  onCustomise={() => setCustomiseOpen(true)}
                  onCreateSession={() => createSessionMutation.mutate()}
                  onCreateAndStart={() => createAndStartMutation.mutate()}
                />
              </div>
              <div className="flex flex-col gap-4 lg:flex-1">
                {builderRun.explanation && builderRun.explanation.length > 0 && (
                  <RecommendationExplanation
                    reasoning=""
                    evidence={builderRun.explanation}
                  />
                )}
                {builderRun.preview && (
                  <SessionPreview preview={builderRun.preview} />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <CustomizeSessionDrawer
        open={customiseOpen}
        onOpenChange={setCustomiseOpen}
        recommendation={builderRun?.recommendation ?? null}
        onSave={(req) => customiseMutation.mutate(req)}
        isSaving={customiseMutation.isPending}
      />
    </div>
  );
}
