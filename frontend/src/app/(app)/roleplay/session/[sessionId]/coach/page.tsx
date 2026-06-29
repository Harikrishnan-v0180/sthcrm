'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Loader2, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { rolePlayApi } from '@/lib/api/client';
import type { CategoryScore, RolePlayEvaluation, RolePlaySession } from '@/lib/api/types';
import { useCoachDebrief } from '@/hooks/use-coach-debrief';
import { CoachDebriefHeader } from '@/components/roleplay/coach/coach-debrief-header';
import { CoachProgressSteps } from '@/components/roleplay/coach/coach-progress-steps';
import { CoachConversation } from '@/components/roleplay/coach/coach-conversation';
import { CoachVoiceControls } from '@/components/roleplay/coach/coach-voice-controls';
import { OverallScoreCard } from '@/components/roleplay/coach/overall-score-card';
import { CoachRadarChart } from '@/components/roleplay/coach/coach-radar-chart';
import { WeakTurnPanel } from '@/components/roleplay/coach/weak-turn-panel';
import { CoachingRecommendationCard } from '@/components/roleplay/coach/coaching-recommendation-card';
import { RetryResponsePanel } from '@/components/roleplay/coach/retry-response-panel';
import { ResponseComparison } from '@/components/roleplay/coach/response-comparison';
import { ScoreImprovementCard } from '@/components/roleplay/coach/score-improvement-card';
import { CompleteCoachingDialog } from '@/components/roleplay/coach/complete-coaching-dialog';
import { DebriefActionBar, type DebriefUIStep } from '@/components/roleplay/coach/debrief-action-bar';
import { ReviewPerformanceStep } from '@/components/roleplay/coach/review-performance-step';

// ── Helpers ───────────────────────────────────────────────────────────────────

function loadSavedStep(sessionId: string): DebriefUIStep {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = sessionStorage.getItem(`cds_step_${sessionId}`);
    if (!raw) return 1;
    const n = parseInt(raw, 10);
    return (n >= 1 && n <= 4 ? n : 1) as DebriefUIStep;
  } catch {
    return 1;
  }
}

function saveStep(sessionId: string, step: DebriefUIStep) {
  try { sessionStorage.setItem(`cds_step_${sessionId}`, String(step)); } catch { /* ignore */ }
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CoachDebriefPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();

  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [uiStep, setUiStepState] = useState<DebriefUIStep>(1);
  const [hasStartedConversation, setHasStartedConversation] = useState(false);
  const hasStartedRef = useRef(false);
  const beginCoachingRef = useRef<() => Promise<void>>(async () => {});

  // Stable setter that also persists the step
  const setUiStep = useCallback((s: DebriefUIStep) => {
    setUiStepState(s);
    saveStep(sessionId, s);
  }, [sessionId]);

  // ── Data queries ──────────────────────────────────────────────────────────
  const { data: sessionData } = useQuery({
    queryKey: ['roleplay-session', sessionId],
    queryFn: () => rolePlayApi.getSession(sessionId).then(r => r.data as RolePlaySession),
    enabled: !!sessionId,
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } })?.response?.status ?? 0;
      if ([400, 401, 403, 404, 409, 422].includes(status)) return false;
      return status >= 500 && failureCount < 1;
    },
    refetchOnWindowFocus: false,
  });

  const { data: evaluationData } = useQuery({
    queryKey: ['roleplay-evaluation', sessionId],
    queryFn: () => rolePlayApi.getEvaluation(sessionId).then(r => r.data as RolePlayEvaluation),
    enabled: !!sessionId,
    retry: (failureCount, error) => {
      const status = (error as { response?: { status?: number } })?.response?.status ?? 0;
      if ([400, 401, 403, 404, 409, 422].includes(status)) return false;
      return status >= 500 && failureCount < 1;
    },
    refetchOnWindowFocus: false,
  });

  const languageCode = sessionData?.languageCode ?? 'en-IN';

  // ── Coach debrief hook ────────────────────────────────────────────────────
  const {
    debriefState,
    debrief,
    turns,
    weakTurns,
    selectedWeakTurn,
    latestRetry,
    partialTranscript,
    isCoachSpeaking,
    isListening,
    voiceWarning,
    startDebrief,
    beginCoaching,
    submitReflection,
    startRetry,
    submitRetry,
    completeDebrief,
    pauseDebrief,
    resumeDebrief,
    selectWeakTurn,
    replayLastCoachMessage,
    askAboutScore,
    setTextInput,
    textInput,
    error: debriefError,
    ttsError,
    clearTtsError,
    coachVoiceLabel,
  } = useCoachDebrief({
    sessionId,
    languageCode,
    onError: (msg) => toast.error(msg),
  });

  // Keep beginCoachingRef stable so effects can call the latest version
  useEffect(() => {
    beginCoachingRef.current = beginCoaching;
  }, [beginCoaching]);

  // ── On mount: restore saved step + silently preload data ──────────────────
  useEffect(() => {
    const saved = loadSavedStep(sessionId);
    if (saved >= 2) {
      setUiStepState(saved as DebriefUIStep);
      setHasStartedConversation(true);
      hasStartedRef.current = true;
    }
    startDebrief({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When data finishes loading and the user has started the conversation,
  // automatically begin the coaching audio + state machine.
  useEffect(() => {
    if (debriefState === 'READY' && hasStartedRef.current) {
      beginCoachingRef.current();
    }
  }, [debriefState]);

  // Auto-advance uiStep based on hook state changes
  useEffect(() => {
    if (!hasStartedRef.current) return;
    if (['RETRY_READY', 'RETRY_LISTENING', 'SCORING_RETRY'].includes(debriefState)) {
      setUiStep(3);
    } else if (['COMPARISON_READY', 'COMPLETING', 'COMPLETED'].includes(debriefState)) {
      setUiStep(4);
    }
  }, [debriefState, setUiStep]);

  // ── Derived state ─────────────────────────────────────────────────────────
  const categoryScores: CategoryScore[] = useMemo(
    () => evaluationData?.categoryScores ?? [],
    [evaluationData],
  );

  const categoryNames: string[] = useMemo(
    () => categoryScores.map(cs => cs.category as string ?? '').filter(Boolean),
    [categoryScores],
  );

  const isDebriefCompleted = debriefState === 'COMPLETED' || debrief?.status === 'COMPLETED';

  const hasCoachInteraction = useMemo(
    () => turns.some(t => t.speaker === 'EMPLOYEE'),
    [turns],
  );

  const completedSteps = useMemo((): Set<number> => {
    const done = new Set<number>();
    for (let i = 1; i < uiStep; i++) done.add(i);
    if (isDebriefCompleted) done.add(4);
    return done;
  }, [uiStep, isDebriefCompleted]);

  const unlockedSteps = useMemo((): Set<number> => {
    const steps = new Set<number>([1]);
    if (hasStartedConversation || turns.length > 0 || isDebriefCompleted) steps.add(2);
    const inRetryOrBeyond =
      ['RETRY_READY', 'RETRY_LISTENING', 'SCORING_RETRY', 'COMPARISON_READY', 'COMPLETED'].includes(debriefState) ||
      (debrief?.currentStage != null &&
        ['RETRY_PREPARATION', 'RETRY', 'RETRY_SCORING', 'COMPARISON', 'NEXT_ACTION', 'COMPLETED'].includes(
          debrief.currentStage,
        ));
    if (inRetryOrBeyond || latestRetry != null) steps.add(3);
    if (latestRetry != null || debriefState === 'COMPARISON_READY' || isDebriefCompleted) steps.add(4);
    return steps;
  }, [hasStartedConversation, turns.length, debriefState, debrief, latestRetry, isDebriefCompleted]);

  const recommendation = selectedWeakTurn?.coachingRecommendation ?? null;

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleStartConversation() {
    setHasStartedConversation(true);
    hasStartedRef.current = true;
    setUiStep(2);
    // If data already loaded, begin immediately; otherwise the READY effect fires it
    if (debriefState === 'READY') {
      await beginCoaching();
    }
  }

  function handleNavigateToStep(step: DebriefUIStep) {
    if (step === uiStep) return;
    if (!unlockedSteps.has(step) && !completedSteps.has(step)) return;
    setUiStep(step);
  }

  function handleBack() {
    if (uiStep > 1) setUiStep((uiStep - 1) as DebriefUIStep);
  }

  async function handleComplete() {
    setIsCompleting(true);
    try {
      await completeDebrief();
      setShowCompleteDialog(false);
      toast.success('Coaching session completed!');
      router.push(`/roleplay/result/${sessionId}`);
    } catch {
      toast.error('Could not complete the session. Please try again.');
    } finally {
      setIsCompleting(false);
    }
  }

  function handleSubmitText() {
    const text = textInput.trim();
    if (!text) return;
    if (['RETRY_READY', 'RETRY_LISTENING'].includes(debriefState)) {
      submitRetry(text);
    } else {
      submitReflection(text);
    }
    setTextInput('');
  }

  function handleTryAnother() {
    if (weakTurns.length > 1) {
      const others = weakTurns.filter(t => t.turnId !== selectedWeakTurn?.turnId);
      if (others.length > 0) selectWeakTurn(others[0]);
    }
    setUiStep(3);
    startRetry();
  }

  // ── Error / failed state ──────────────────────────────────────────────────
  if (debriefState === 'FAILED') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-red-50">
          <AlertTriangle className="size-6 text-red-500" />
        </div>
        <p className="text-sm text-neutral-600">
          {debriefError ?? 'Failed to start the coaching session.'}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push(`/roleplay/result/${sessionId}`)}>
            <ArrowLeft className="mr-2 size-4" />
            Back to Results
          </Button>
          <Button
            onClick={handleStartConversation}
            className="bg-violet-600 text-white hover:bg-violet-700"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col bg-neutral-50 lg:h-screen lg:overflow-hidden">

      {/* Header */}
      <CoachDebriefHeader
        session={sessionData ?? null}
        evaluation={evaluationData ?? null}
        sessionId={sessionId}
      />

      {/* Progress stepper */}
      <div className="shrink-0 border-b border-neutral-100 bg-white px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <CoachProgressSteps
            currentStep={uiStep}
            completedSteps={completedSteps}
            unlockedSteps={unlockedSteps}
            onStepClick={(s) => handleNavigateToStep(s as DebriefUIStep)}
          />
          <div className="flex items-center gap-3">
            {voiceWarning && (
              <p className="hidden text-[11px] text-amber-600 sm:block">{voiceWarning}</p>
            )}
            {coachVoiceLabel && (
              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline">
                {coachVoiceLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Step 1: Review Performance (full-width) ── */}
      {uiStep === 1 ? (
        <ReviewPerformanceStep
          evaluation={evaluationData ?? null}
          categoryScores={categoryScores}
          isLoadingDebrief={debriefState === 'LOADING'}
        />
      ) : (
        /* ── Steps 2–4: Two-column coaching layout ── */
        <div className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:overflow-hidden">
          <div className="flex h-full flex-col gap-4 lg:flex-row lg:items-stretch">

            {/* Left column: Conversation (65%) */}
            <div className="flex min-h-[60vh] flex-col overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm lg:min-h-0 lg:w-[65%]">
              <CoachConversation
                turns={turns}
                debriefState={debriefState}
                partialTranscript={partialTranscript}
                onReplay={replayLastCoachMessage}
              />

              {/* TTS error banner */}
              {ttsError && (
                <div className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                  <AlertTriangle className="size-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                  <span className="flex-1">Voice playback failed. Text is still visible above.</span>
                  <button
                    type="button"
                    onClick={replayLastCoachMessage}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 font-medium hover:bg-amber-100"
                  >
                    <RotateCcw className="size-3 shrink-0" aria-hidden="true" />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={clearTtsError}
                    className="rounded p-0.5 hover:bg-amber-100"
                    aria-label="Dismiss TTS error"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </div>
              )}

              <CoachVoiceControls
                debriefState={debriefState}
                isListening={isListening}
                isCoachSpeaking={isCoachSpeaking}
                textInput={textInput}
                categoryNames={categoryNames}
                onTextChange={setTextInput}
                onSubmitText={handleSubmitText}
                onStartRetry={startRetry}
                onPause={pauseDebrief}
                onResume={resumeDebrief}
                onComplete={() => setShowCompleteDialog(true)}
                onAskAboutScore={askAboutScore}
              />
            </div>

            {/* Right column: Analysis panel (35%) */}
            <div className="flex flex-col gap-4 pb-4 lg:w-[35%] lg:overflow-y-auto">

              {/* Step 2: performance overview */}
              {uiStep === 2 && evaluationData && (
                <OverallScoreCard evaluation={evaluationData} />
              )}
              {uiStep === 2 && categoryScores.length > 0 && (
                <CoachRadarChart categoryScores={categoryScores} />
              )}

              {/* Steps 2–3: weak turn context */}
              {uiStep <= 3 && selectedWeakTurn && (
                <WeakTurnPanel
                  weakTurns={weakTurns}
                  selectedWeakTurn={selectedWeakTurn}
                  onSelectTurn={selectWeakTurn}
                />
              )}

              {/* Step 2: coaching recommendation */}
              {uiStep === 2 && recommendation && (
                <CoachingRecommendationCard recommendation={recommendation} />
              )}

              {/* Step 3: retry panel */}
              {uiStep === 3 && selectedWeakTurn && (
                <RetryResponsePanel
                  debriefState={debriefState}
                  selectedWeakTurn={selectedWeakTurn}
                  isListening={isListening && debriefState === 'RETRY_LISTENING'}
                  onStartRetry={startRetry}
                  textInput={textInput}
                  partialTranscript={partialTranscript}
                  onTextChange={setTextInput}
                  onSubmitRetry={submitRetry}
                />
              )}

              {/* Step 4: comparison */}
              {uiStep === 4 && latestRetry && (
                <>
                  <ResponseComparison retry={latestRetry} />
                  <ScoreImprovementCard
                    retry={latestRetry}
                    onTryAnother={handleTryAnother}
                    onComplete={() => setShowCompleteDialog(true)}
                    hasMoreWeakTurns={weakTurns.length > 1}
                    isCompleting={isCompleting}
                  />
                </>
              )}

              {/* Step 4 with no retry yet — show an empty state prompt */}
              {uiStep === 4 && !latestRetry && (
                <div className="rounded-2xl border border-neutral-100 bg-white p-6 text-center shadow-sm">
                  <p className="text-sm font-medium text-neutral-600">No retry attempt yet</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    Go back to Step 3 to practise an improved response.
                  </p>
                  <button
                    type="button"
                    onClick={() => setUiStep(3)}
                    className="mt-3 text-xs font-medium text-violet-600 underline underline-offset-2 hover:text-violet-800"
                  >
                    Go to Retry & Improve
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Bottom action bar */}
      <DebriefActionBar
        uiStep={uiStep}
        isCompleted={isDebriefCompleted}
        hasEvaluationData={evaluationData != null}
        isDataLoading={debriefState === 'LOADING'}
        hasCoachInteraction={hasCoachInteraction}
        hasRetry={latestRetry != null}
        isCompleting={isCompleting}
        onBackToResults={() => router.push(`/roleplay/result/${sessionId}`)}
        onStartConversation={handleStartConversation}
        onBack={handleBack}
        onContinueToRetry={() => {
          setUiStep(3);
          // Only auto-start retry audio if we're in the right hook state
          if (['LISTENING', 'PAUSED'].includes(debriefState)) {
            startRetry();
          }
        }}
        onContinueToCompare={() => setUiStep(4)}
        onSkipRetry={() => setUiStep(4)}
        onComplete={() => setShowCompleteDialog(true)}
      />

      {/* Completion confirmation dialog */}
      <CompleteCoachingDialog
        open={showCompleteDialog}
        onOpenChange={setShowCompleteDialog}
        onConfirm={handleComplete}
        isCompleting={isCompleting}
        hasRetry={latestRetry != null}
      />
    </div>
  );
}
