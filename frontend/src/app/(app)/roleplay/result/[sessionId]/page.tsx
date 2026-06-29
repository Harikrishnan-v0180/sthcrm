'use client';

import { use, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import {
  ArrowLeft, Download, Loader2, CheckCircle, ArrowRight, Trophy,
  TrendingUp, MessageSquare, Clock, Activity, Lightbulb,
  ShieldCheck, Star, RefreshCw, AlertCircle, XCircle, Quote, Brain,
} from 'lucide-react';
import { toast } from 'sonner';
import { rolePlayApi } from '@/lib/api/client';
import type {
  RolePlayEvaluation,
  RolePlaySession,
  PerformanceBand,
  EvaluationCategory,
  ObjectionAnalysisItem,
} from '@/lib/api/types';
import { isEnabledLanguage } from '@/lib/roleplay/languages';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface PageProps {
  params: Promise<{ sessionId: string }>;
}

// ── Config ────────────────────────────────────────────────────────────────────

const BAND_CONFIG: Record<
  PerformanceBand,
  { label: string; ring: string; text: string; bg: string; badge: string; bar: string }
> = {
  CRITICAL_COACHING_REQUIRED: {
    label: 'Critical Coaching Required',
    ring: '#dc2626',
    text: 'text-red-700',
    bg: 'bg-red-50',
    badge: 'bg-red-100 text-red-700 border-red-300',
    bar: 'bg-red-600',
  },
  NEEDS_IMPROVEMENT: {
    label: 'Needs Improvement',
    ring: '#f97316',
    text: 'text-orange-600',
    bg: 'bg-orange-50',
    badge: 'bg-orange-100 text-orange-700 border-orange-200',
    bar: 'bg-orange-500',
  },
  DEVELOPING: {
    label: 'Developing',
    ring: '#f59e0b',
    text: 'text-amber-600',
    bg: 'bg-amber-50',
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
  },
  GOOD: {
    label: 'Good',
    ring: '#10b981',
    text: 'text-emerald-600',
    bg: 'bg-emerald-50',
    badge: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
  },
  VERY_GOOD: {
    label: 'Very Good',
    ring: '#3b82f6',
    text: 'text-blue-600',
    bg: 'bg-blue-50',
    badge: 'bg-blue-100 text-blue-700 border-blue-200',
    bar: 'bg-blue-500',
  },
  EXCELLENT: {
    label: 'Excellent',
    ring: '#dc2626',
    text: 'text-brand-red-600',
    bg: 'bg-brand-red-50',
    badge: 'bg-brand-red-50 text-brand-red-700 border-brand-red-200',
    bar: 'bg-brand-red-500',
  },
  // Legacy
  POOR: {
    label: 'Poor',
    ring: '#ef4444',
    text: 'text-red-600',
    bg: 'bg-red-50',
    badge: 'bg-red-100 text-red-700 border-red-200',
    bar: 'bg-red-500',
  },
  AVERAGE: {
    label: 'Average',
    ring: '#f59e0b',
    text: 'text-amber-600',
    bg: 'bg-amber-50',
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
  },
};

const CAT_LABELS: Record<EvaluationCategory, { label: string; icon: string }> = {
  OPENING_AND_PROFESSIONALISM:  { label: 'Opening',           icon: '👋' },
  LEAD_QUALIFICATION:           { label: 'Qualification',     icon: '🎯' },
  ACTIVE_LISTENING:             { label: 'Listening',         icon: '👂' },
  PROJECT_KNOWLEDGE:            { label: 'Project Knowledge', icon: '🏗️' },
  OBJECTION_HANDLING:           { label: 'Objection Handling',icon: '🛡️' },
  COMMUNICATION_CLARITY:        { label: 'Communication',     icon: '💬' },
  COMPLIANCE_AND_ACCURACY:      { label: 'Compliance',        icon: '✅' },
  CLOSING_AND_NEXT_ACTION:      { label: 'Closing',           icon: '🤝' },
};

function catColor(score: number, max: number) {
  const pct = max > 0 ? (score / max) * 100 : 0;
  if (pct >= 90) return { bar: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50' };
  if (pct >= 70) return { bar: 'bg-blue-500',    text: 'text-blue-600',    bg: 'bg-blue-50' };
  if (pct >= 55) return { bar: 'bg-amber-500',   text: 'text-amber-600',   bg: 'bg-amber-50' };
  return               { bar: 'bg-red-500',       text: 'text-red-600',     bg: 'bg-red-50' };
}

const EMOTION_STYLE: Record<string, string> = {
  EXCITED:   'bg-emerald-100 text-emerald-700 border-emerald-300',
  CONVINCED: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  SATISFIED: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  INTERESTED:'bg-blue-100   text-blue-700    border-blue-300',
  CURIOUS:   'bg-sky-100    text-sky-700     border-sky-300',
  NEUTRAL:   'bg-neutral-100 text-neutral-600 border-neutral-300',
  HESITANT:  'bg-amber-100  text-amber-700   border-amber-300',
  SKEPTICAL: 'bg-orange-100 text-orange-700  border-orange-300',
  FRUSTRATED:'bg-red-100    text-red-700     border-red-300',
  IMPATIENT: 'bg-red-100    text-red-700     border-red-300',
};

// ── Score ring ────────────────────────────────────────────────────────────────

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  return (
    <svg viewBox="0 0 100 100" className="size-36">
      <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="10" />
      <circle
        cx="50" cy="50" r={r}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 50 50)"
        style={{ transition: 'stroke-dashoffset 1s ease' }}
      />
      <text x="50" y="44" textAnchor="middle" fontSize="22" fontWeight="700" fill={color}>
        {score}
      </text>
      <text x="50" y="60" textAnchor="middle" fontSize="10" fill="#94a3b8">
        / 100
      </text>
    </svg>
  );
}

// ── Mini score bar ────────────────────────────────────────────────────────────

function ScoreBar({ score, max }: { score: number; max: number }) {
  const c = catColor(score, max);
  const pct = max > 0 ? Math.round((score / max) * 100) : 0;
  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center justify-between">
        <span className={cn('text-sm font-bold', c.text)}>{score}</span>
        <span className="text-xs text-neutral-400">/ {max}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
        <div
          className={cn('h-full rounded-full transition-all duration-700', c.bar)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ResultPage({ params }: PageProps) {
  const { sessionId } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: sessionData } = useQuery({
    queryKey: ['roleplay-session', sessionId],
    queryFn: () => rolePlayApi.getSession(sessionId),
  });

  const {
    data: evalData,
    isLoading: evalLoading,
    refetch: refetchEval,
  } = useQuery({
    queryKey: ['roleplay-evaluation', sessionId],
    queryFn: async () => {
      try {
        const response = await rolePlayApi.getEvaluation(sessionId);
        if (response.status === 202) return null;
        return response;
      } catch (err) {
        const status = (err as AxiosError)?.response?.status;
        if (status === 404) return null;
        throw err;
      }
    },
    retry: false,
    // Stop polling once we have actual evaluation data (completed or failed)
    refetchInterval: (query) => (query.state.data?.data ? false : 3000),
    refetchIntervalInBackground: false,
  });

  const session = sessionData?.data as RolePlaySession | undefined;
  const evaluation = evalData?.data as RolePlayEvaluation | undefined;

  const isFailed = evaluation !== undefined
    && evaluation !== null
    && evaluation.overallScore == null
    && !!evaluation.failureCode;

  const isTooShort = isFailed && evaluation?.failureCode === 'INSUFFICIENT_TRANSCRIPT';

  const isProcessing = !evalLoading && !evaluation;
  const band = evaluation?.performanceBand ? BAND_CONFIG[evaluation.performanceBand] : null;
  const isCompleted = evaluation !== undefined && evaluation !== null && evaluation.overallScore != null;

  const employeeTurns = session?.turns.filter((t) => t.speaker === 'EMPLOYEE') ?? [];
  const customerTurns = session?.turns.filter((t) => t.speaker === 'CUSTOMER') ?? [];
  const avgWords = employeeTurns.length
    ? Math.round(employeeTurns.reduce((s, t) => s + t.text.split(' ').length, 0) / employeeTurns.length)
    : 0;
  const emotionTrail = customerTurns.filter((t) => t.customerEmotion).map((t) => t.customerEmotion as string);

  // Track how long we've been in processing state so we can surface a manual retry.
  // Never auto-retry when the session is too short — it will always fail the same way.
  const pollCountRef = useRef(0);
  const [showRetryPrompt, setShowRetryPrompt] = useState(false);
  useEffect(() => {
    if (!isProcessing || isTooShort) { pollCountRef.current = 0; setShowRetryPrompt(false); return; }
    pollCountRef.current += 1;
    // Show retry button after 3 polls (~15 s); auto-trigger after 6 polls (~30 s)
    if (pollCountRef.current >= 3) setShowRetryPrompt(true);
    if (pollCountRef.current === 6) retryMutation.mutate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evalData]);

  const retryMutation = useMutation({
    mutationFn: () => rolePlayApi.retryEvaluation(sessionId),
    onSettled: () => {
      queryClient.resetQueries({ queryKey: ['roleplay-evaluation', sessionId] });
      pollCountRef.current = 0;
    },
  });

  const handleRetry = () => retryMutation.mutate();

  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const res = await rolePlayApi.downloadReport(sessionId);
      const blob = new Blob([res.data as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ROLEPLAY-${sessionId.slice(0, 8).toUpperCase()}-Complete-Report.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Delay revocation so the browser has time to process the download click
      // before the object URL is invalidated.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('Failed to download report. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  }

  function handlePracticeAgain() {
    if (!session) { router.push('/roleplay'); return; }
    const params = new URLSearchParams();
    params.set('projectId', session.projectId);
    params.set('scenarioId', session.scenarioId);
    params.set('personaId', session.personaId);
    params.set('difficulty', session.difficulty);
    const lang = isEnabledLanguage(session.languageCode) ? session.languageCode : 'en-IN';
    params.set('language', lang);
    params.set('avatarGender', session.avatarGender);
    params.set('startMode', session.conversationStartMode);
    params.set('duration', String(session.maximumDurationSeconds));
    if (!isEnabledLanguage(session.languageCode)) {
      params.set('langWarning', '1');
    }
    router.push(`/roleplay?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">

      {/* ── Back navigation ────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => router.push('/roleplay')}
        className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700"
        aria-label="Back to Role-Play History"
      >
        <ArrowLeft className="size-4" />
        Back to Role-Play History
      </button>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-neutral-900">
            <Trophy className="size-6 text-amber-500" />
            Practice Report
          </h1>
          {session && (
            <p className="mt-1 text-sm text-neutral-500">
              {session.scenarioName} · {session.personaName} · {session.difficulty}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {isCompleted && (
            <Button
              variant="outline"
              onClick={handleDownload}
              disabled={isDownloading}
              className="whitespace-nowrap"
            >
              {isDownloading ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Download className="mr-1.5 size-4" />
              )}
              {isDownloading ? 'Preparing Report…' : 'Download Complete Report'}
            </Button>
          )}
          {isCompleted && (
            <Button
              onClick={() => router.push(`/roleplay/session/${sessionId}/coach`)}
              className="whitespace-nowrap bg-violet-600 text-white hover:bg-violet-700"
            >
              <Brain className="mr-1.5 size-4" />
              Start AI Coach Debrief
            </Button>
          )}
          <Button
            onClick={handlePracticeAgain}
            className="whitespace-nowrap bg-brand-red-600 text-white hover:bg-brand-red-700"
          >
            Practice Again
            <ArrowRight className="ml-1.5 size-4" />
          </Button>
        </div>
      </header>

      {/* ── Initial loading ─────────────────────────────────────────────── */}
      {evalLoading && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-100 bg-white py-12 text-center shadow-sm">
          <Loader2 className="size-8 animate-spin text-brand-red-500" />
          <p className="text-sm font-medium text-neutral-700">Evaluating your performance…</p>
          <p className="text-xs text-neutral-400">This may take up to 30 seconds.</p>
        </div>
      )}

      {/* ── Queued / processing ─────────────────────────────────────────── */}
      {isProcessing && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-amber-100 bg-amber-50 py-10 text-center">
          {retryMutation.isPending ? (
            <Loader2 className="size-6 animate-spin text-brand-red-500" />
          ) : (
            <Loader2 className="size-6 animate-spin text-amber-500" />
          )}
          <div>
            <p className="text-sm font-medium text-neutral-700">
              {retryMutation.isPending ? 'Starting evaluation…' : 'Analysing your role-play session…'}
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">This page auto-refreshes every 3 seconds.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => refetchEval()}
              className="flex items-center gap-1.5 text-xs text-amber-700 underline underline-offset-2 hover:text-amber-800"
            >
              <RefreshCw className="size-3" /> Check now
            </button>
            {showRetryPrompt && (
              <Button
                size="sm"
                onClick={handleRetry}
                disabled={retryMutation.isPending}
                className="bg-brand-red-600 text-white hover:bg-brand-red-700"
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Run Evaluation
              </Button>
            )}
          </div>
          {showRetryPrompt && (
            <p className="text-xs text-neutral-400">
              Taking longer than expected — click Run Evaluation to trigger it now.
            </p>
          )}
        </div>
      )}

      {/* ── FAILED: session too short ───────────────────────────────────── */}
      {isTooShort && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-amber-100 bg-amber-50 py-10 text-center">
          <MessageSquare className="size-8 text-amber-500" />
          <div>
            <p className="text-base font-semibold text-neutral-800">
              Not enough conversation to evaluate
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              This session contains fewer than two complete conversation exchanges.
              Complete a longer practice session to receive a reliable evaluation.
            </p>
            <div className="mt-3 flex justify-center gap-6 text-xs text-neutral-400">
              <span>
                Employee turns recorded:{' '}
                <strong className="text-neutral-600">{employeeTurns.length}</strong>
              </span>
              <span>
                AI customer turns recorded:{' '}
                <strong className="text-neutral-600">{customerTurns.length}</strong>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => router.push('/roleplay')}
              className="border-amber-300 text-amber-700 hover:bg-amber-100"
            >
              ← Back to Role-Play History
            </Button>
            <Button
              onClick={handlePracticeAgain}
              className="bg-brand-red-600 text-white hover:bg-brand-red-700"
            >
              Practice Again
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── FAILED: evaluation error ────────────────────────────────────── */}
      {isFailed && !isTooShort && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-red-100 bg-red-50 py-10 text-center">
          <XCircle className="size-8 text-red-500" />
          <div>
            <p className="text-base font-semibold text-neutral-800">
              Evaluation could not be completed
            </p>
            {evaluation?.overallSummary ? (
              <p className="mt-1 text-sm text-neutral-500">{evaluation.overallSummary}</p>
            ) : (
              <p className="mt-1 text-sm text-neutral-500">
                An error occurred while analysing your session. Please retry.
              </p>
            )}
            {evaluation?.failureCode && (
              <p className="mt-2 font-mono text-xs text-neutral-400">{evaluation.failureCode}</p>
            )}
          </div>
          <Button
            onClick={handleRetry}
            className="bg-brand-red-600 text-white hover:bg-brand-red-700"
          >
            <RefreshCw className="mr-1.5 size-4" />
            Retry Evaluation
          </Button>
        </div>
      )}

      {/* ── Completed evaluation ─────────────────────────────────────────── */}
      {isCompleted && evaluation && band && (
        <>
          {/* ── Hero score card ───────────────────────────────────────── */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-xl">
            <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-brand-red-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-12 size-48 rounded-full bg-amber-500/10 blur-3xl" />

            <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              <div className="flex-shrink-0">
                <ScoreRing score={evaluation.overallScore ?? 0} color={band.ring} />
              </div>

              <div className="flex-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className={cn('rounded-full border px-3 py-0.5 text-xs font-semibold', band.badge)}>
                    {band.label}
                  </span>
                  {evaluation.rubricScore != null
                    && evaluation.rubricScore !== evaluation.overallScore && (
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-0.5 text-xs font-semibold text-amber-300">
                      Rubric: {evaluation.rubricScore}/100 (capped)
                    </span>
                  )}
                  <span
                    className={cn(
                      'rounded-full border px-3 py-0.5 text-xs font-semibold',
                      evaluation.complianceStatus === 'PASS'
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-700'
                        : evaluation.complianceStatus === 'PASS_WITH_WARNINGS'
                          ? 'border-amber-300 bg-amber-100 text-amber-700'
                          : 'border-red-300 bg-red-100 text-red-700',
                    )}
                  >
                    <ShieldCheck className="mr-1 inline size-3" />
                    {evaluation.complianceStatus ?? 'PASS'}
                  </span>
                </div>

                {evaluation.overallSummary && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {evaluation.overallSummary}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
                  {evaluation.primaryStrength && (
                    <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
                      <Star className="mt-0.5 size-3.5 flex-shrink-0 text-emerald-400" />
                      <span className="text-xs text-emerald-300">{evaluation.primaryStrength}</span>
                    </div>
                  )}
                  {evaluation.primaryImprovement && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                      <Lightbulb className="mt-0.5 size-3.5 flex-shrink-0 text-amber-400" />
                      <span className="text-xs text-amber-300">{evaluation.primaryImprovement}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Conversation stats ────────────────────────────────────── */}
          {session && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { icon: <MessageSquare className="size-4 text-blue-500" />, label: 'Total Turns', value: String(session.turns.length), bg: 'bg-blue-50 border-blue-100' },
                { icon: <TrendingUp className="size-4 text-violet-500" />,  label: 'Your Turns',  value: String(employeeTurns.length), bg: 'bg-violet-50 border-violet-100' },
                { icon: <Clock className="size-4 text-emerald-500" />,      label: 'Avg Words',   value: String(avgWords), bg: 'bg-emerald-50 border-emerald-100' },
                { icon: <Activity className="size-4 text-amber-500" />,     label: 'Difficulty',  value: session.difficulty ?? '—', bg: 'bg-amber-50 border-amber-100' },
              ].map((m) => (
                <div key={m.label} className={cn('rounded-xl border p-4', m.bg)}>
                  <div className="flex items-center gap-1.5">{m.icon}<span className="text-[11px] font-medium text-neutral-500">{m.label}</span></div>
                  <div className="mt-1 text-2xl font-bold text-neutral-800">{m.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* ── Compliance warnings ────────────────────────────────────── */}
          {(evaluation.complianceWarnings?.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-red-100">
                  <AlertCircle className="size-4 text-red-600" />
                </div>
                <h3 className="text-sm font-semibold text-red-700">Compliance Warnings</h3>
              </div>
              <div className="space-y-2">
                {(evaluation.complianceWarnings ?? []).map((w) => (
                  <div
                    key={w.id}
                    className={cn(
                      'flex items-start gap-2.5 rounded-xl border px-3 py-2',
                      w.severity === 'CRITICAL'
                        ? 'border-red-200 bg-red-50'
                        : 'border-amber-200 bg-amber-50',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                        w.severity === 'CRITICAL'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-700',
                      )}
                    >
                      {w.severity}
                    </span>
                    <span className="text-sm text-neutral-700">{w.description}</span>
                    {w.sequenceNumber && (
                      <span className="ml-auto flex-shrink-0 text-xs text-neutral-400">
                        turn {w.sequenceNumber}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Category scores ───────────────────────────────────────── */}
          {(evaluation.categoryScores?.length ?? 0) > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-neutral-800">Category Breakdown</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(evaluation.categoryScores ?? []).map((cat) => {
                  const cfg = catColor(cat.score, cat.maximumScore);
                  const meta = CAT_LABELS[cat.category] ?? { label: cat.category, icon: '📊' };
                  return (
                    <div
                      key={cat.category}
                      className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm"
                    >
                      {/* Header row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{meta.icon}</span>
                          <p className="text-sm font-semibold text-neutral-800">{meta.label}</p>
                        </div>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', cfg.bg, cfg.text)}>
                          {cat.label ?? (cat.score >= cat.maximumScore * 0.9 ? 'Excellent' : cat.score >= cat.maximumScore * 0.7 ? 'Good' : 'Needs Work')}
                        </span>
                      </div>

                      <ScoreBar score={cat.score} max={cat.maximumScore} />

                      {cat.feedback && (
                        <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">{cat.feedback}</p>
                      )}

                      {/* Evidence */}
                      {(cat.evidence?.length ?? 0) > 0 && (
                        <div className="mt-3 space-y-2">
                          {(cat.evidence ?? []).slice(0, 2).map((ev) => (
                            <div key={ev.id} className="rounded-lg border border-neutral-100 bg-neutral-50 p-2.5">
                              {ev.excerpt && (
                                <div className="mb-1.5 flex items-start gap-1.5">
                                  <Quote className="mt-0.5 size-3 flex-shrink-0 text-neutral-400" />
                                  <p className="text-[11px] italic text-neutral-500">
                                    &ldquo;{ev.excerpt.length > 100 ? ev.excerpt.slice(0, 100) + '…' : ev.excerpt}&rdquo;
                                  </p>
                                </div>
                              )}
                              <p className="text-[11px] leading-relaxed text-neutral-600">
                                {ev.observation}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Category strengths / improvements */}
                      {((cat.strengths?.length ?? 0) > 0 || (cat.improvements?.length ?? 0) > 0) && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {(cat.strengths?.length ?? 0) > 0 && (
                            <div>
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                                Strengths
                              </p>
                              <ul className="space-y-0.5">
                                {(cat.strengths ?? []).slice(0, 2).map((s, i) => (
                                  <li key={i} className="flex items-start gap-1">
                                    <span className="mt-1.5 size-1 flex-shrink-0 rounded-full bg-emerald-500" />
                                    <span className="text-[11px] text-neutral-600">{s}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {(cat.improvements?.length ?? 0) > 0 && (
                            <div>
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-amber-600">
                                To Improve
                              </p>
                              <ul className="space-y-0.5">
                                {(cat.improvements ?? []).slice(0, 2).map((s, i) => (
                                  <li key={i} className="flex items-start gap-1">
                                    <span className="mt-1.5 size-1 flex-shrink-0 rounded-full bg-amber-500" />
                                    <span className="text-[11px] text-neutral-600">{s}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── Strengths & Improvements ─────────────────────────────── */}
          {((evaluation.strengths?.length ?? 0) > 0 || (evaluation.improvementAreas?.length ?? 0) > 0) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(evaluation.strengths?.length ?? 0) > 0 && (
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex size-7 items-center justify-center rounded-full bg-emerald-100">
                      <CheckCircle className="size-4 text-emerald-600" />
                    </div>
                    <h3 className="text-sm font-semibold text-emerald-700">What You Did Well</h3>
                  </div>
                  <ul className="space-y-2">
                    {(evaluation.strengths ?? []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="mt-1 size-1.5 flex-shrink-0 rounded-full bg-emerald-500" />
                        <span className="text-sm text-neutral-700">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(evaluation.improvementAreas?.length ?? 0) > 0 && (
                <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex size-7 items-center justify-center rounded-full bg-amber-100">
                      <Lightbulb className="size-4 text-amber-600" />
                    </div>
                    <h3 className="text-sm font-semibold text-amber-700">Areas to Improve</h3>
                  </div>
                  <ul className="space-y-2">
                    {(evaluation.improvementAreas ?? []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="mt-1 size-1.5 flex-shrink-0 rounded-full bg-amber-500" />
                        <span className="text-sm text-neutral-700">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ── Emotion trajectory ────────────────────────────────────── */}
          {emotionTrail.length > 0 && (
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Activity className="size-4 text-neutral-400" />
                <h3 className="text-sm font-semibold text-neutral-700">Customer Emotion Journey</h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {emotionTrail.map((e, i) => {
                  const cls = EMOTION_STYLE[e] ?? 'bg-neutral-100 text-neutral-600 border-neutral-300';
                  return (
                    <div key={i} className="flex items-center gap-1">
                      <span className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', cls)}>
                        {i + 1}. {e.charAt(0) + e.slice(1).toLowerCase()}
                      </span>
                      {i < emotionTrail.length - 1 && (
                        <ArrowRight className="size-3 text-neutral-300" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Qualification analysis ────────────────────────────────── */}
          {evaluation.qualificationAnalysis && (
            <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-neutral-800">Lead Qualification</h3>
              <div className="grid grid-cols-2 gap-4">
                {evaluation.qualificationAnalysis.captured.length > 0 && (
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                      Captured ({evaluation.qualificationAnalysis.captured.length})
                    </p>
                    <ul className="space-y-1">
                      {evaluation.qualificationAnalysis.captured.map((item, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle className="size-3 flex-shrink-0 text-emerald-500" />
                          <span className="text-xs text-neutral-700">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {evaluation.qualificationAnalysis.missing.length > 0 && (
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-amber-600">
                      Missing ({evaluation.qualificationAnalysis.missing.length})
                    </p>
                    <ul className="space-y-1">
                      {evaluation.qualificationAnalysis.missing.map((item, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <AlertCircle className="size-3 flex-shrink-0 text-amber-500" />
                          <span className="text-xs text-neutral-700">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Objection analysis ───────────────────────────────────── */}
          {evaluation.objectionAnalysis && evaluation.objectionAnalysis.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-neutral-800">Objection Handling</h2>
              <div className="space-y-3">
                {evaluation.objectionAnalysis.map((obj: ObjectionAnalysisItem, i: number) => {
                  const quality = obj.responseQuality;
                  const qualityCfg = quality === 'FULLY_HANDLED'
                    ? { cls: 'bg-emerald-100 text-emerald-700', label: 'Fully Handled' }
                    : quality === 'PARTIALLY_HANDLED'
                      ? { cls: 'bg-amber-100 text-amber-700', label: 'Partially Handled' }
                      : { cls: 'bg-red-100 text-red-700', label: 'Not Handled' };
                  return (
                    <div key={i} className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-neutral-700">{obj.objectionType}</span>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', qualityCfg.cls)}>
                          {qualityCfg.label}
                        </span>
                      </div>
                      {obj.analysis && (
                        <p className="text-xs text-neutral-600">{obj.analysis}</p>
                      )}
                      {obj.recommendedResponse && quality !== 'FULLY_HANDLED' && (
                        <div className="mt-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                            Better response
                          </p>
                          <p className="text-xs text-neutral-700">{obj.recommendedResponse}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── Recommended responses (coaching) ─────────────────────── */}
          {(evaluation.recommendedResponses?.length ?? 0) > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-neutral-800">Coaching Tips</h2>
              <div className="space-y-4">
                {(evaluation.recommendedResponses ?? []).map((rec) => (
                  <div key={rec.id} className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
                    {rec.employeeResponse && (
                      <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-3">
                        <AlertCircle className="size-3.5 flex-shrink-0 text-red-500" />
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-red-500">
                            Turn {rec.turnSequence} — You said
                          </p>
                          <p className="text-sm italic text-neutral-700">&quot;{rec.employeeResponse}&quot;</p>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                      <CheckCircle className="size-3.5 flex-shrink-0 text-emerald-500" />
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Better response</p>
                        <p className="text-sm text-neutral-800">&quot;{rec.recommendedResponse}&quot;</p>
                      </div>
                    </div>
                    {rec.reason && (
                      <p className="mt-2.5 flex items-start gap-1.5 text-xs text-neutral-400">
                        <Lightbulb className="mt-0.5 size-3 flex-shrink-0" />
                        {rec.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── Next practice plan ───────────────────────────────────── */}
          {evaluation.nextPracticeRecommendation && (
            <div className="rounded-2xl border border-brand-red-100 bg-gradient-to-r from-brand-red-50 to-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-brand-red-100">
                  <TrendingUp className="size-4 text-brand-red-600" />
                </div>
                <h3 className="text-sm font-semibold text-brand-red-700">Next Practice</h3>
              </div>
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 w-16 flex-shrink-0 mt-0.5">Scenario</span>
                  <span className="text-sm text-neutral-800">{evaluation.nextPracticeRecommendation.scenario}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 w-16 flex-shrink-0">Level</span>
                  <span className="rounded-full bg-brand-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-red-700">
                    {evaluation.nextPracticeRecommendation.difficulty}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 w-16 flex-shrink-0 mt-0.5">Focus</span>
                  <span className="text-sm text-neutral-600">{evaluation.nextPracticeRecommendation.focus}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Full Transcript ───────────────────────────────────────────── */}
      {session && session.turns.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-neutral-800">Full Transcript</h2>
          <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
            <div className="space-y-3">
              {session.turns.map((turn) => (
                <div
                  key={turn.id}
                  className={cn(
                    'max-w-[82%] rounded-2xl px-4 py-3',
                    turn.speaker === 'EMPLOYEE'
                      ? 'ml-auto rounded-br-sm bg-brand-red-600 text-white'
                      : 'rounded-bl-sm border border-neutral-100 bg-neutral-50 text-neutral-800',
                  )}
                >
                  <p className={cn(
                    'mb-1 text-[10px] font-semibold uppercase tracking-wide',
                    turn.speaker === 'EMPLOYEE' ? 'text-brand-red-200' : 'text-neutral-400',
                  )}>
                    {turn.speaker === 'EMPLOYEE' ? 'You' : session.personaName}
                  </p>
                  <p className="text-sm leading-relaxed">{turn.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
