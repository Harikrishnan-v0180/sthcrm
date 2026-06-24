'use client';

import { use, useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, Clock, Mic, MicOff, Pause, Play, Square, Loader2,
  Send, RefreshCcw, Bot, User,
} from 'lucide-react';
import { rolePlayApi } from '@/lib/api/client';
import type { RolePlaySession } from '@/lib/api/types';
import { useRolePlaySession } from '@/hooks/use-roleplay-session';
import { getRolePlayLanguageLabel } from '@/lib/roleplay/languages';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { RolePlayVideoAvatar } from '@/components/roleplay/avatar/role-play-video-avatar';

interface PageProps {
  params: Promise<{ sessionId: string }>;
}

const DIFFICULTY_DISPLAY: Record<string, string> = {
  BEGINNER:     '1/5 – Beginner',
  INTERMEDIATE: '2/5 – Intermediate',
  ADVANCED:     '3/5 – Advanced',
  EXPERT:       '4/5 – Expert',
};

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  CREATED:           { label: 'Ready',            cls: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  INITIALISING:      { label: 'Starting…',         cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  AI_AUDIO_LOADING:  { label: 'Loading audio…',    cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  AI_SPEAKING:       { label: 'AI Speaking',        cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  LISTENING:         { label: 'Listening',          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EMPLOYEE_SPEAKING: { label: 'You are speaking…',  cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  STT_PROCESSING:    { label: 'Transcribing…',      cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  AI_GENERATING:     { label: 'Thinking…',          cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  RECOVERABLE_ERROR: { label: 'Error',              cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  PAUSED:            { label: 'Paused',             cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  COMPLETING:        { label: 'Completing…',        cls: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  COMPLETED:         { label: 'Completed',          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED:            { label: 'Error',              cls: 'bg-red-50 text-red-700 border-red-200' },
  READY:             { label: 'Ready',              cls: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
};

const LISTENING_TIMEOUT_S = 30;

// Ring progress indicator
function RingProgress({ pct, size = 72, stroke = 5, color = '#5b5ceb' }: {
  pct: number; size?: number; stroke?: number; color?: string;
}) {
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const dash = circ * (1 - pct / 100);
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="rgba(0,0,0,0.06)" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
        stroke={color} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={dash}
        style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
    </svg>
  );
}

// Star rating row

// Waveform bars
function WaveformBars({ active, color = '#5b5ceb' }: { active: boolean; color?: string }) {
  return (
    <div className="flex items-center gap-[2px] h-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="w-[2.5px] rounded-full"
          style={{
            background: color,
            height: active ? '100%' : '30%',
            transformOrigin: 'center',
            animation: active ? `rp-waveform-bar 0.7s ease-in-out infinite` : 'none',
            animationDelay: `${i * 0.1}s`,
            transition: 'height 0.2s ease',
          }} />
      ))}
    </div>
  );
}

export default function LiveSessionPage({ params }: PageProps) {
  const { sessionId } = use(params);
  const router = useRouter();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [permissionRequested, setPermissionRequested] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [listeningCountdown, setListeningCountdown] = useState(LISTENING_TIMEOUT_S);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const listeningTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: sessionData } = useQuery({
    queryKey: ['roleplay-session', sessionId],
    queryFn: () => rolePlayApi.getSession(sessionId),
    staleTime: Infinity,
  });

  const session = sessionData?.data as RolePlaySession | undefined;

  const {
    phase,
    turns,
    partialTranscript,
    currentEmotion: _currentEmotion,
    isMuted,
    error,
    ttsError,
    voiceWarning: _voiceWarning,
    isSpeechSupported,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    toggleMute,
    finishMyTurn,
    submitTextTurn,
    retryVoice,
    retryStart,
    dismissError,
  } = useRolePlaySession({
    sessionId,
    language: session?.languageCode ?? 'en-IN',
    avatarGender: session?.avatarGender ?? 'MALE',
    conversationStartMode: session?.conversationStartMode ?? 'AI_STARTS',
  });

  // Timer
  useEffect(() => {
    if (phase === 'COMPLETED' || phase === 'FAILED') return;
    const interval = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // 10-second listening countdown
  useEffect(() => {
    if (phase === 'LISTENING') {
      setListeningCountdown(LISTENING_TIMEOUT_S);
      listeningTimerRef.current = setInterval(() => {
        setListeningCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(listeningTimerRef.current!);
            finishMyTurn();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (listeningTimerRef.current) {
        clearInterval(listeningTimerRef.current);
        listeningTimerRef.current = null;
      }
      setListeningCountdown(LISTENING_TIMEOUT_S);
    }
    return () => {
      if (listeningTimerRef.current) clearInterval(listeningTimerRef.current);
    };
  }, [phase, finishMyTurn]);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, partialTranscript, phase]);

  async function handleStart() {
    if (permissionRequested) return;
    setPermissionRequested(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      toast.error('Microphone permission denied. Please allow access and reload.');
      setPermissionRequested(false);
      return;
    }
    await startSession();
  }

  async function handleComplete() {
    setShowCompleteConfirm(false);
    await completeSession();
    router.push(`/roleplay/result/${sessionId}`);
  }

  const handleTextSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const text = typedText.trim();
    if (!text) return;
    setTypedText('');
    submitTextTurn(text);
  }, [typedText, submitTextTurn]);

  function handleBack() {
    if (phase === 'CREATED' || phase === 'COMPLETED' || phase === 'FAILED') {
      router.push('/roleplay');
    } else {
      setShowLeaveConfirm(true);
    }
  }

  function handleLeaveConfirmed() {
    pauseSession();
    setShowLeaveConfirm(false);
    router.push('/roleplay');
  }

  if (!session) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const characterName = session.personaName || 'AI Customer';
  const maxSeconds = session.maximumDurationSeconds ?? 1200;
  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const statusInfo = STATUS_CONFIG[phase] ?? STATUS_CONFIG.READY;
  const progressPct = Math.min(100, Math.round((elapsedSeconds / maxSeconds) * 100));
  const isListeningPhase = phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING';
  const isAiPhase = phase === 'AI_SPEAKING' || phase === 'AI_AUDIO_LOADING' || phase === 'AI_GENERATING';
  const isBusy = phase === 'AI_GENERATING' || phase === 'STT_PROCESSING' || phase === 'COMPLETING' || phase === 'COMPLETED' || phase === 'INITIALISING';


  const lastAiTurn = [...turns].reverse().find((t) => t.speaker === 'CUSTOMER');
  const showSpeechBubble = (phase === 'AI_SPEAKING' || phase === 'AI_AUDIO_LOADING') && lastAiTurn;

  const progressEncouragement =
    progressPct < 20 ? "Warm up! Get the conversation started." :
    progressPct < 50 ? "Keep going! You're doing well." :
    progressPct < 80 ? "Great progress! Push through to the finish." :
    "Almost there! Wrap it up strong.";


  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-background">

      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <header className="flex shrink-0 items-center gap-4 border-b border-border bg-card/95 px-5 py-3 shadow-xs backdrop-blur-sm">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">Back to Role-Play Setup</span>
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-foreground">
                {session.scenarioName}
              </span>
              <Badge className={cn('shrink-0 border text-[11px]', statusInfo.cls)}>
                {statusInfo.label}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Language: {getRolePlayLanguageLabel(session.languageCode)}
              {' · '}Difficulty: {DIFFICULTY_DISPLAY[session.difficulty] ?? session.difficulty}
              {' · '}{characterName}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono text-sm text-muted-foreground">
            <Clock className="size-3.5 text-muted-foreground/60" />
            <span>{formatTime(elapsedSeconds)}</span>
            <span className="text-muted-foreground/40">/</span>
            <span>{formatTime(maxSeconds)}</span>
          </div>
          <button
            disabled={isBusy}
            onClick={() => setShowCompleteConfirm(true)}
            className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {phase === 'COMPLETING' ? 'Completing…' : 'Complete Session'}
          </button>
        </div>
      </header>

      {/* ── MAIN CONTENT ───────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden px-4 pt-4 pb-0">

        {/* VIDEO STAGE — intentionally dark canvas for the avatar */}
        <div
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border shadow-md"
          style={{
            background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(91,92,235,0.15) 0%, transparent 55%), linear-gradient(180deg,#12102a 0%,#0a0910 100%)',
          }}
        >
          {/* Live badge */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center px-4 pt-3">
            <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 backdrop-blur-sm">
              <span className="size-1.5 animate-pulse rounded-full bg-red-400" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Live Role-Play Session
              </span>
            </div>
          </div>

          {/* Ambient glow */}
          <div className="pointer-events-none absolute inset-0 z-0 transition-all duration-700">
            {isAiPhase && (
              <div className="absolute inset-0"
                style={{ background: 'radial-gradient(ellipse 65% 45% at 50% 20%, rgba(91,92,235,0.20) 0%, transparent 65%)' }} />
            )}
            {isListeningPhase && (
              <div className="absolute inset-0"
                style={{ background: 'radial-gradient(ellipse 65% 45% at 50% 20%, rgba(16,185,129,0.18) 0%, transparent 65%)' }} />
            )}
          </div>

          {/* Video hero */}
          <div className="relative z-[2] min-h-0 flex-1">
            <RolePlayVideoAvatar phase={phase} characterName={characterName} />
          </div>

          {/* Speech bubble */}
          {showSpeechBubble && (
            <div className="absolute bottom-20 left-4 z-10 max-w-[55%]">
              <div className="rounded-2xl rounded-bl-sm border border-white/10 bg-black/75 px-4 py-3 shadow-xl backdrop-blur-sm">
                <div className="mb-2">
                  <WaveformBars active color="#a78bfa" />
                </div>
                <p className="text-sm leading-relaxed text-white/90">{lastAiTurn.text}</p>
              </div>
            </div>
          )}

          {/* Listening indicator with countdown */}
          {phase === 'LISTENING' && (
            <div className="absolute bottom-20 left-4 z-10 flex items-center gap-2.5 rounded-full border border-emerald-400/30 bg-black/65 px-3.5 py-1.5 backdrop-blur-sm">
              <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-emerald-300">Listening…</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs text-emerald-300/70">{listeningCountdown}s</span>
                <div className="h-1 w-14 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-emerald-400 transition-all duration-1000"
                    style={{ width: `${(listeningCountdown / LISTENING_TIMEOUT_S) * 100}%` }} />
                </div>
              </div>
            </div>
          )}

          {phase === 'EMPLOYEE_SPEAKING' && (
            <div className="absolute bottom-20 left-4 z-10 flex items-center gap-2.5 rounded-full border border-emerald-400/30 bg-black/65 px-3.5 py-1.5 backdrop-blur-sm">
              <WaveformBars active color="#34d399" />
              <span className="text-xs font-medium text-emerald-300">You are speaking…</span>
            </div>
          )}

          {phase === 'AI_GENERATING' && (
            <div className="absolute bottom-20 left-4 z-10 flex items-center gap-2 rounded-full border border-violet-400/25 bg-black/65 px-3.5 py-1.5 backdrop-blur-sm">
              <Loader2 className="size-3 animate-spin text-violet-300" />
              <span className="text-xs font-medium text-violet-300">AI is thinking…</span>
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div className="absolute inset-x-4 bottom-4 z-10 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 shadow-sm">
              <span className="flex-1 text-xs text-red-700">{error}</span>
              <button onClick={dismissError} className="text-red-400 hover:text-red-600">✕</button>
            </div>
          )}

          {ttsError && (
            <div className="absolute inset-x-4 bottom-4 z-10 rounded-xl border border-amber-200 bg-amber-50 p-3 shadow-sm">
              <p className="mb-2 text-center text-xs text-amber-800">{ttsError}</p>
              <div className="flex gap-2">
                <button onClick={retryVoice}
                  className="flex-1 rounded-lg border border-amber-300 bg-white py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50">
                  Retry Voice
                </button>
                <button onClick={dismissError}
                  className="flex-1 rounded-lg bg-amber-600 py-1.5 text-xs font-medium text-white hover:bg-amber-700">
                  Continue Text
                </button>
              </div>
            </div>
          )}

          {!isSpeechSupported && (
            <div className="absolute inset-x-4 bottom-4 z-10 rounded-xl border border-red-200 bg-red-50 p-2 text-center text-xs text-red-700 shadow-sm">
              Speech recognition not supported. Use Chrome or Edge.
            </div>
          )}

        </div>

        {/* ── RIGHT SIDEBAR ──────────────────────────────────────── */}
        <div className="flex w-[272px] shrink-0 flex-col gap-3 overflow-hidden">

          {/* Session Progress */}
          <div className="shrink-0 rounded-xl border border-border bg-card p-4 shadow-xs">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Session Progress
            </h3>
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <RingProgress pct={progressPct} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-sm font-bold text-foreground">{progressPct}%</span>
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{formatTime(elapsedSeconds)}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{progressEncouragement}</p>
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all duration-700"
                style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          {/* Live Transcript */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            <div className="shrink-0 border-b border-border px-4 py-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Transcript
              </h3>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {turns.length === 0 && phase === 'CREATED' && (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted">
                    <Mic className="size-5 text-muted-foreground" />
                  </div>
                  <p className="text-xs text-muted-foreground">Start session to begin the conversation</p>
                </div>
              )}

              {turns.map((turn) => {
                const isEmployee = turn.speaker === 'EMPLOYEE';
                return (
                  <div key={turn.id} className={cn('flex gap-2', isEmployee ? 'flex-row-reverse' : 'flex-row')}>
                    <div className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full',
                      isEmployee ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                    )}>
                      {isEmployee ? <User className="size-3" /> : <Bot className="size-3" />}
                    </div>
                    <div className="max-w-[82%]">
                      <div className={cn(
                        'rounded-xl px-3 py-2 text-xs leading-relaxed',
                        isEmployee
                          ? 'rounded-tr-sm bg-primary text-primary-foreground'
                          : 'rounded-tl-sm border border-border bg-muted text-foreground',
                      )}>
                        <div className={cn(
                          'mb-1 text-[10px] font-semibold uppercase tracking-wide',
                          isEmployee ? 'text-primary-foreground/70' : 'text-muted-foreground',
                        )}>
                          {isEmployee ? 'You' : 'AI Mentor'}
                        </div>
                        {turn.text}
                      </div>
                      <p className="mt-0.5 px-1 text-[10px] text-muted-foreground/60">
                        {new Date(turn.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                );
              })}

              {partialTranscript && (
                <div className="flex flex-row-reverse gap-2">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="size-3" />
                  </div>
                  <div className="max-w-[82%] rounded-xl rounded-tr-sm border border-primary/20 bg-primary/5 px-3 py-2 text-xs italic text-foreground">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-primary">You (speaking…)</div>
                    {partialTranscript}
                  </div>
                </div>
              )}

              {phase === 'EMPLOYEE_SPEAKING' && !partialTranscript && (
                <div className="flex flex-row-reverse gap-2">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <User className="size-3" />
                  </div>
                  <div className="rounded-xl rounded-tr-sm border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-primary">You (recording…)</div>
                    <WaveformBars active color="#5b5ceb" />
                  </div>
                </div>
              )}

              {(phase === 'AI_GENERATING' || phase === 'AI_AUDIO_LOADING' || phase === 'STT_PROCESSING') && (
                <div className="flex gap-2">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Bot className="size-3" />
                  </div>
                  <div className="rounded-xl rounded-tl-sm border border-border bg-muted px-3 py-2 text-xs text-foreground">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {phase === 'STT_PROCESSING' ? 'Transcribing…' : 'AI Mentor'}
                    </div>
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="size-1.5 animate-bounce rounded-full bg-primary/40"
                          style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Text input fallback */}
            {(phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING') && (
              <form onSubmit={handleTextSubmit}
                className="shrink-0 border-t border-border bg-muted/40 p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={typedText}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder="Type your response…"
                    className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button type="submit" disabled={!typedText.trim()}
                    className="flex items-center justify-center rounded-lg bg-primary px-2.5 py-1.5 text-primary-foreground hover:opacity-90 disabled:opacity-30">
                    <Send className="size-3" />
                  </button>
                </div>
              </form>
            )}
          </div>

        </div>
      </div>

      {/* ── BOTTOM CONTROLS ──────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center justify-center gap-4 border-t border-border bg-card/95 py-4 shadow-xs backdrop-blur-sm">

        {phase === 'CREATED' && (
          <button onClick={handleStart} disabled={permissionRequested}
            className="flex items-center gap-2 rounded-xl bg-primary px-8 py-3 font-medium text-primary-foreground shadow-sm transition-all hover:opacity-90 disabled:opacity-50">
            {permissionRequested
              ? <><Loader2 className="size-4 animate-spin" />Connecting…</>
              : <><Mic className="size-4" />Start Session</>}
          </button>
        )}

        {phase === 'FAILED' && turns.length === 0 && (
          <button onClick={() => { retryStart(); setPermissionRequested(false); }}
            className="flex items-center gap-2 rounded-xl bg-primary px-8 py-3 font-medium text-primary-foreground hover:opacity-90">
            <RefreshCcw className="size-4" />Retry Session
          </button>
        )}

        {phase !== 'CREATED' && phase !== 'COMPLETED' && phase !== 'FAILED' && (
          <>
            {/* Pause / Resume */}
            <button
              onClick={phase === 'PAUSED' ? resumeSession : pauseSession}
              disabled={['INITIALISING', 'STT_PROCESSING', 'COMPLETING', 'AI_GENERATING'].includes(phase)}
              className="flex items-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-medium text-foreground transition-all hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              {phase === 'PAUSED'
                ? <><Play className="size-4" />Resume</>
                : <><Pause className="size-4" />Pause Session</>}
            </button>

            {/* Main speak button */}
            <div className="relative">
              {phase === 'LISTENING' && (
                <svg className="absolute -inset-1.5 -rotate-90" width={76} height={76}>
                  <circle cx={38} cy={38} r={34} fill="none" strokeWidth={3} stroke="rgba(91,92,235,0.12)" />
                  <circle cx={38} cy={38} r={34} fill="none" strokeWidth={3}
                    stroke="#5b5ceb" strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 34}
                    strokeDashoffset={2 * Math.PI * 34 * (1 - listeningCountdown / LISTENING_TIMEOUT_S)}
                    style={{ transition: 'stroke-dashoffset 1s linear' }} />
                </svg>
              )}
              <button
                onClick={() => { if (isListeningPhase) finishMyTurn(); }}
                disabled={!isListeningPhase}
                className={cn(
                  'relative flex size-16 items-center justify-center rounded-full shadow-md transition-all',
                  isListeningPhase
                    ? 'bg-primary text-primary-foreground shadow-primary/25 hover:opacity-90'
                    : 'bg-muted text-muted-foreground cursor-not-allowed opacity-50',
                  phase === 'EMPLOYEE_SPEAKING' && 'animate-pulse',
                )}
              >
                {isMuted ? <MicOff className="size-6" /> : <Mic className="size-6" />}
              </button>
            </div>

            {/* Mute toggle */}
            {isListeningPhase && (
              <button onClick={toggleMute}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all',
                  isMuted
                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'border-border bg-background text-foreground hover:bg-muted',
                )}>
                {isMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                {isMuted ? 'Unmute' : 'Mute'}
              </button>
            )}

            {/* End session */}
            <button onClick={() => setShowCompleteConfirm(true)} disabled={isBusy}
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700 transition-all hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40">
              <Square className="size-4" />End Session
            </button>
          </>
        )}

        {phase === 'COMPLETED' && (
          <button onClick={() => router.push(`/roleplay/result/${sessionId}`)}
            className="flex items-center gap-2 rounded-xl bg-primary px-8 py-3 font-medium text-primary-foreground hover:opacity-90">
            View Results →
          </button>
        )}
      </div>

      {/* ── LEAVE CONFIRM ──────────────────────────────────────────── */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-lg">
            <h3 className="text-base font-semibold text-foreground">Leave this session?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Your current practice session may be marked as abandoned.</p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setShowLeaveConfirm(false)}
                className="flex-1 rounded-xl border border-border bg-background py-2.5 text-sm font-medium text-foreground hover:bg-muted">
                Stay
              </button>
              <button onClick={handleLeaveConfirmed}
                className="flex-1 rounded-xl bg-destructive py-2.5 text-sm font-medium text-white hover:opacity-90">
                Leave Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── COMPLETE CONFIRM ───────────────────────────────────────── */}
      {showCompleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-lg">
            <h3 className="text-base font-semibold text-foreground">Complete Session?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your conversation will be saved and evaluated. You can view your report after.
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setShowCompleteConfirm(false)}
                className="flex-1 rounded-xl border border-border bg-background py-2.5 text-sm font-medium text-foreground hover:bg-muted">
                Keep Going
              </button>
              <button onClick={handleComplete} disabled={phase === 'COMPLETING'}
                className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
                {phase === 'COMPLETING'
                  ? <span className="flex items-center justify-center gap-1.5"><Loader2 className="size-4 animate-spin" />Completing…</span>
                  : 'Complete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
