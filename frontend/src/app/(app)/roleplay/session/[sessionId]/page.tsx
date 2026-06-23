'use client';

import { use, useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Mic, MicOff, Clock, Send, RefreshCcw } from 'lucide-react';
import { rolePlayApi } from '@/lib/api/client';
import type { RolePlaySession } from '@/lib/api/types';
import { useRolePlaySession } from '@/hooks/use-roleplay-session';
import { AvatarStage } from '@/components/roleplay/avatar-stage';
import { getRolePlayLanguageLabel } from '@/lib/roleplay/languages';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PageProps {
  params: Promise<{ sessionId: string }>;
}


const DIFFICULTY_DISPLAY: Record<string, string> = {
  BEGINNER: '1/5',
  INTERMEDIATE: '2/5',
  ADVANCED: '3/5',
  EXPERT: '4/5',
};

const STATUS_CONFIG: Record<string, { label: string; badgeClass: string }> = {
  CREATED:           { label: 'Ready',             badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  INITIALISING:      { label: 'Starting…',         badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  AI_AUDIO_LOADING:  { label: 'Loading audio…',    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  AI_SPEAKING:       { label: 'AI Speaking',       badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  LISTENING:         { label: 'Listening',         badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EMPLOYEE_SPEAKING: { label: 'You are speaking…', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  STT_PROCESSING:    { label: 'Transcribing…',     badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  AI_GENERATING:     { label: 'Thinking…',         badgeClass: 'bg-brand-red-50 text-brand-red-700 border-brand-red-200' },
  RECOVERABLE_ERROR: { label: 'Error',             badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  PAUSED:            { label: 'Paused',            badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  COMPLETING:        { label: 'Completing…',       badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  COMPLETED:         { label: 'Completed',         badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED:            { label: 'Error',             badgeClass: 'bg-red-50 text-red-700 border-red-200' },
  READY:             { label: 'Ready',             badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  // Legacy aliases kept for backward compatibility
  AI_PREPARING:      { label: 'Starting…',         badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  FINALIZING_TRANSCRIPT: { label: 'Transcribing…', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  PROCESSING:        { label: 'Thinking…',         badgeClass: 'bg-brand-red-50 text-brand-red-700 border-brand-red-200' },
};

export default function LiveSessionPage({ params }: PageProps) {
  const { sessionId } = use(params);
  const router = useRouter();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [permissionRequested, setPermissionRequested] = useState(false);
  const [typedText, setTypedText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement>(null);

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
    currentEmotion,
    isMuted,
    error,
    ttsError,
    voiceWarning,
    isSpeechSupported,
    selectedVoiceLabel,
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

  // Auto-scroll transcript to newest message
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

  const sessionActive =
    phase !== 'CREATED' &&
    phase !== 'COMPLETED' &&
    phase !== 'FAILED';

  // Phases where the mic/VAD should be active
  const isListeningPhase = phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING';
  // Phases where AI is generating or speaking (mic should be off)
  const isAiPhase =
    phase === 'AI_GENERATING' ||
    phase === 'AI_AUDIO_LOADING' ||
    phase === 'AI_SPEAKING' ||
    phase === 'STT_PROCESSING' ||
    phase === 'INITIALISING';

  function handleBack() {
    if (phase === 'CREATED') {
      router.push('/roleplay');
    } else if (phase === 'COMPLETED' || phase === 'FAILED') {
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
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  const characterName = session.personaName || 'AI Customer';
  const maxSeconds = session.maximumDurationSeconds ?? 1200;
  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const statusInfo = STATUS_CONFIG[phase] ?? STATUS_CONFIG.READY;
  const voiceActiveForWaveform = isListeningPhase;

  return (
    <div className="flex flex-col gap-4">
      {/* Back navigation */}
      <button
        type="button"
        onClick={handleBack}
        className="flex w-fit items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700"
        aria-label="Back to Role-Play History"
      >
        <ArrowLeft className="size-4" />
        {phase === 'CREATED' ? 'Back to Role-Play Setup' : 'Back to Role-Play History'}
      </button>

      {/* Session header */}
      <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display truncate text-sm font-semibold text-neutral-900">
              {session.scenarioName}
            </span>
            <Badge className={cn('flex-shrink-0 border text-xs', statusInfo.badgeClass)}>
              {statusInfo.label}
            </Badge>
          </div>
          <div className="mt-0.5 text-xs text-neutral-500">
            Language: {getRolePlayLanguageLabel(session.languageCode)} · Difficulty:{' '}
            {DIFFICULTY_DISPLAY[session.difficulty] ?? session.difficulty} · {characterName}
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono text-sm text-neutral-600">
            <Clock className="size-3.5 text-neutral-400" />
            {formatTime(elapsedSeconds)} / {formatTime(maxSeconds)}
          </div>
          <Button
            size="sm"
            disabled={
              phase === 'AI_GENERATING' ||
              phase === 'STT_PROCESSING' ||
              phase === 'COMPLETING' ||
              phase === 'COMPLETED' ||
              phase === 'INITIALISING'
            }
            className="bg-brand-red-600 text-white hover:bg-brand-red-700 disabled:opacity-60"
            onClick={() => setShowCompleteConfirm(true)}
          >
            {phase === 'COMPLETING' ? 'Completing…' : 'Complete Session'}
          </Button>
        </div>
      </div>

      {/* Main two-column grid */}
      <div
        className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_288px]"
        style={{ height: 'calc(100vh - 16rem)' }}
      >
        {/* Transcript card */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0 border-b border-neutral-100 py-3">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Live Transcript
            </CardTitle>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {turns.length === 0 && phase === 'CREATED' && (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <Mic className="mb-2 size-8 text-neutral-200" />
                <p className="text-sm text-neutral-500">Press Start Practice to begin.</p>
              </div>
            )}

            {turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  'flex gap-2',
                  turn.speaker === 'EMPLOYEE' ? 'flex-row-reverse' : 'flex-row',
                )}
              >
                <div
                  className={cn(
                    'max-w-[78%] rounded-2xl px-4 py-2.5 text-sm',
                    turn.speaker === 'EMPLOYEE'
                      ? 'rounded-tr-sm bg-brand-navy-700 text-white'
                      : 'rounded-tl-sm border border-neutral-200 bg-white text-neutral-800 shadow-sm',
                  )}
                >
                  <div
                    className={cn(
                      'mb-1 text-[10px] font-semibold uppercase tracking-wide',
                      turn.speaker === 'EMPLOYEE' ? 'text-blue-200' : 'text-neutral-400',
                    )}
                  >
                    {turn.speaker === 'EMPLOYEE' ? 'You' : 'Customer'}
                  </div>
                  <p className="leading-relaxed">{turn.text}</p>
                  {turn.customerEmotion && turn.speaker === 'CUSTOMER' && (
                    <div className="mt-1 text-[10px] text-neutral-400">
                      {turn.customerEmotion.charAt(0) +
                        turn.customerEmotion.slice(1).toLowerCase()}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Partial transcript bubble (text, if present) */}
            {partialTranscript && (
              <div className="flex flex-row-reverse gap-2">
                <div className="max-w-[78%] rounded-2xl rounded-tr-sm border border-brand-navy-200 bg-brand-navy-50 px-4 py-2.5 text-sm text-brand-navy-800">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-brand-navy-400">
                    You (speaking&hellip;)
                  </div>
                  <p className="italic">{partialTranscript}</p>
                </div>
              </div>
            )}

            {/* Recording indicator — shown while VAD captures audio (no text available yet) */}
            {phase === 'EMPLOYEE_SPEAKING' && !partialTranscript && (
              <div className="flex flex-row-reverse gap-2">
                <div className="max-w-[78%] rounded-2xl rounded-tr-sm border border-brand-navy-200 bg-brand-navy-50 px-4 py-2.5 text-sm text-brand-navy-800">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-brand-navy-400">
                    You (recording&hellip;)
                  </div>
                  <div className="flex items-center gap-[3px] h-4">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="w-[3px] rounded-full bg-brand-navy-500"
                        style={{
                          height: '100%',
                          transformOrigin: 'center',
                          animation: 'rp-waveform-bar 0.7s ease-in-out infinite',
                          animationDelay: `${i * 0.12}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* AI generating / loading indicator */}
            {(phase === 'AI_GENERATING' || phase === 'AI_AUDIO_LOADING' || phase === 'STT_PROCESSING') && (
              <div className="flex flex-row gap-2">
                <div className="rounded-2xl rounded-tl-sm border border-neutral-200 bg-white px-4 py-3 shadow-sm">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
                    {phase === 'STT_PROCESSING' ? 'You (transcribing…)' : 'Customer'}
                  </div>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="size-2 animate-bounce rounded-full bg-neutral-300"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={transcriptEndRef} />
          </CardContent>

          {/* Transcript footer */}
          <div className="flex-shrink-0 border-t border-neutral-100 bg-neutral-50 px-4 py-2.5">
            {error && (
              <div className="mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                <span className="flex-1">{error}</span>
                <button
                  onClick={dismissError}
                  className="text-neutral-400 hover:text-neutral-600"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Start Session — shown when CREATED; Retry Session — shown when FAILED with no turns */}
            {phase === 'CREATED' && (
              <div className="flex justify-end pb-1">
                <Button
                  onClick={handleStart}
                  disabled={permissionRequested}
                  className="bg-brand-red-600 text-white hover:bg-brand-red-700"
                >
                  {permissionRequested ? (
                    <><Loader2 className="mr-1.5 size-4 animate-spin" />Connecting…</>
                  ) : (
                    <><Mic className="mr-1.5 size-4" />Start Session</>
                  )}
                </Button>
              </div>
            )}

            {phase === 'FAILED' && turns.length === 0 && (
              <div className="flex justify-end pb-1">
                <Button
                  onClick={() => { retryStart(); setPermissionRequested(false); }}
                  className="bg-brand-red-600 text-white hover:bg-brand-red-700"
                >
                  <RefreshCcw className="mr-1.5 size-4" />
                  Retry Session
                </Button>
              </div>
            )}

            <TranscriptStatusLine phase={phase} />
            {(phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING') && (
              <form
                onSubmit={handleTextSubmit}
                className="mt-2 flex gap-2"
              >
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Type your response instead…"
                  className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-red-300"
                />
                <button
                  type="submit"
                  disabled={!typedText.trim()}
                  className="flex items-center gap-1 rounded-lg bg-brand-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="size-3.5" />
                </button>
              </form>
            )}
          </div>
        </Card>

        {/* Avatar + Controls card */}
        <Card className="flex flex-col overflow-hidden">
          <CardContent className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
            {/* Avatar stage with video character */}
            <AvatarStage
              gender={session.avatarGender}
              phase={phase}
              emotion={currentEmotion}
              characterName={characterName}
              voiceActive={voiceActiveForWaveform}
              className="w-full flex-shrink-0"
            />

            {/* Voice info */}
            {selectedVoiceLabel && (
              <div className="text-center text-xs text-neutral-400">
                Voice: {selectedVoiceLabel}
              </div>
            )}

            {/* Transient voice info — browser has no matching voice, cloud provider in use */}
            {voiceWarning && !ttsError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-center text-xs text-amber-700">
                {voiceWarning}
              </div>
            )}

            {/* TTS failure — Sarvam could not deliver audio; offer retry or text-only */}
            {ttsError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <p className="mb-2 text-center">{ttsError}</p>
                <div className="flex gap-2">
                  <button
                    onClick={retryVoice}
                    className="flex-1 rounded-md border border-amber-300 bg-white px-2 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50"
                  >
                    Retry Voice
                  </button>
                  <button
                    onClick={dismissError}
                    className="flex-1 rounded-md bg-amber-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                  >
                    Continue with Text
                  </button>
                </div>
              </div>
            )}

            {!isSpeechSupported && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-center text-xs text-red-700">
                Speech recognition not supported. Use Chrome or Edge.
              </div>
            )}

            {/* Controls */}
            <div className="space-y-2">
              {(phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING') && (
                <>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full',
                      isMuted && 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
                    )}
                    onClick={toggleMute}
                  >
                    {isMuted ? (
                      <MicOff className="mr-1.5 size-4" />
                    ) : (
                      <Mic className="mr-1.5 size-4" />
                    )}
                    {isMuted ? 'Unmute' : 'Mute'}
                  </Button>
                  {phase === 'EMPLOYEE_SPEAKING' && (
                    <Button
                      className="w-full bg-brand-navy-700 text-white hover:bg-brand-navy-800"
                      onClick={finishMyTurn}
                    >
                      Done Speaking ✓
                    </Button>
                  )}
                </>
              )}

              {(phase === 'LISTENING' || phase === 'AI_SPEAKING' || phase === 'AI_AUDIO_LOADING') && (
                <Button variant="outline" className="w-full" onClick={pauseSession}>
                  Pause
                </Button>
              )}

              {phase === 'PAUSED' && (
                <Button
                  className="w-full bg-brand-red-600 text-white hover:bg-brand-red-700"
                  onClick={resumeSession}
                >
                  Resume
                </Button>
              )}

              {phase === 'FAILED' && turns.length > 0 && (
                <Button
                  variant="outline"
                  className="w-full border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                  onClick={retryVoice}
                >
                  Retry Voice
                </Button>
              )}

              {phase === 'FAILED' && turns.length === 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-xs text-red-700">
                  {error?.includes('quota') || error?.includes('Quota')
                    ? 'AI quota exceeded — wait a moment and retry.'
                    : 'Session failed to start. Press Retry Session below.'}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leave session confirmation */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6 shadow-lg">
            <h3 className="text-base font-semibold text-neutral-900">Leave this role-play session?</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Your current practice session may be marked as abandoned.
            </p>
            <div className="mt-5 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowLeaveConfirm(false)}
              >
                Stay
              </Button>
              <Button
                className="flex-1 bg-brand-red-600 text-white hover:bg-brand-red-700"
                onClick={handleLeaveConfirmed}
              >
                Leave Session
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Complete confirm modal */}
      {showCompleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6 shadow-lg">
            <h3 className="text-base font-semibold text-neutral-900">Complete Session?</h3>
            <p className="mt-1 text-sm text-neutral-600">
              Your conversation will be saved and evaluated. You can view your report after.
            </p>
            <div className="mt-5 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowCompleteConfirm(false)}
              >
                Keep Going
              </Button>
              <Button
                className="flex-1 bg-brand-red-600 text-white hover:bg-brand-red-700 disabled:opacity-60"
                onClick={handleComplete}
                disabled={phase === 'COMPLETING'}
              >
                {phase === 'COMPLETING' ? (
                  <><Loader2 className="mr-1.5 size-4 animate-spin" />Completing…</>
                ) : 'Complete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TranscriptStatusLine({ phase }: { phase: string }) {
  const lines: Record<string, string> = {
    CREATED:           'Ready — press Start Session to begin.',
    INITIALISING:      'Starting session…',
    LISTENING:         'Listening — speak when ready.',
    EMPLOYEE_SPEAKING: 'You are speaking…',
    STT_PROCESSING:    'Transcribing your speech…',
    AI_GENERATING:     'Generating AI response…',
    AI_AUDIO_LOADING:  'Loading audio…',
    AI_SPEAKING:       'AI customer is speaking…',
    RECOVERABLE_ERROR: 'Something went wrong — you can continue or type your response.',
    PAUSED:            'Session paused.',
    COMPLETING:        'Completing session…',
    COMPLETED:         'Session complete.',
    FAILED:            'An error occurred.',
    // Legacy aliases
    AI_PREPARING:      'Preparing AI customer…',
    FINALIZING_TRANSCRIPT: 'Analysing your response…',
    PROCESSING:        'Generating AI response…',
  };

  return <p className="text-xs text-neutral-500">{lines[phase] ?? 'Waiting…'}</p>;
}
