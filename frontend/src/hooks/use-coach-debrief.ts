'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { rolePlayApi } from '@/lib/api/client';
import { abortCurrentTts, playDebriefTts } from '@/lib/roleplay/tts';
import type {
  CoachDebriefSession,
  CoachDebriefState,
  DebriefTurnItem,
  WeakTurnItem,
  RetryAttempt,
} from '@/lib/api/types';
import { useBrowserSpeechSynthesis } from './use-browser-speech-synthesis';
import { useBrowserSpeechRecognition } from './use-browser-speech-recognition';

interface UseCoachDebriefOptions {
  sessionId: string;
  languageCode?: string;
  onError?: (msg: string) => void;
}

export interface UseCoachDebriefReturn {
  debriefState: CoachDebriefState;
  debrief: CoachDebriefSession | null;
  turns: DebriefTurnItem[];
  weakTurns: WeakTurnItem[];
  selectedWeakTurn: WeakTurnItem | null;
  latestRetry: RetryAttempt | null;
  partialTranscript: string;
  isCoachSpeaking: boolean;
  isListening: boolean;
  voiceSupported: boolean;
  voiceWarning: string | null;
  coachVoiceLabel: string | null;
  startDebrief: (opts?: { silent?: boolean }) => Promise<void>;
  beginCoaching: () => Promise<void>;
  submitReflection: (text: string, requestedCategory?: string) => Promise<void>;
  askAboutScore: (categoryName: string) => Promise<void>;
  startRetry: () => void;
  submitRetry: (text: string) => Promise<void>;
  completeDebrief: () => Promise<void>;
  pauseDebrief: () => void;
  resumeDebrief: () => void;
  selectWeakTurn: (turn: WeakTurnItem) => void;
  replayLastCoachMessage: () => void;
  setTextInput: (text: string) => void;
  textInput: string;
  error: string | null;
  ttsError: string | null;
  clearTtsError: () => void;
}

function generateKey() {
  return crypto.randomUUID();
}

function extractMessage(err: unknown): string {
  const data = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
  const candidate = (data?.detail ?? data?.message) as string | undefined;
  return candidate ?? 'Something went wrong.';
}

/** Human-readable label for the Sarvam speaker shown in the UI. */
function buildVoiceLabel(provider: string | null, speaker: string | null, language: string | null): string | null {
  if (!provider || provider.toLowerCase() !== 'sarvam' || !speaker) return null;
  const langLabel: Record<string, string> = {
    'en-IN': 'English (India)',
    'hi-IN': 'Hindi',
    'te-IN': 'Telugu',
    'ta-IN': 'Tamil',
    'kn-IN': 'Kannada',
  };
  const lang = language ? (langLabel[language] ?? language) : '';
  return `Sarvam · ${speaker.charAt(0).toUpperCase()}${speaker.slice(1)}${lang ? ` · ${lang}` : ''}`;
}

export function useCoachDebrief({
  sessionId,
  languageCode = 'en-IN',
  onError,
}: UseCoachDebriefOptions): UseCoachDebriefReturn {
  // ── Core UI state ─────────────────────────────────────────────────────────────
  const [debriefState, setDebriefState] = useState<CoachDebriefState>('LOADING');
  const [debrief, setDebrief] = useState<CoachDebriefSession | null>(null);
  const [turns, setTurns] = useState<DebriefTurnItem[]>([]);
  const [weakTurns, setWeakTurns] = useState<WeakTurnItem[]>([]);
  const [selectedWeakTurn, setSelectedWeakTurn] = useState<WeakTurnItem | null>(null);
  const [latestRetry, setLatestRetry] = useState<RetryAttempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [isCoachSpeaking, setIsCoachSpeaking] = useState(false);

  // ── Stable refs (survive re-renders without stale closures) ──────────────────
  const debriefStartedRef = useRef(false);
  const debriefRef = useRef<CoachDebriefSession | null>(null);
  const stateRef = useRef<CoachDebriefState>('LOADING');
  const selectedWeakTurnRef = useRef<WeakTurnItem | null>(null);
  const pendingReflectionRef = useRef<string>('');
  const pendingRetryRef = useRef<string>('');
  const turnsRef = useRef<DebriefTurnItem[]>([]);
  const coachingBegunRef = useRef(false);
  // Tracks whether recognition should restart after audio finishes
  const recognitionShouldRestartRef = useRef(false);

  // Keep turnsRef in sync so beginCoaching always sees current turns without deps
  useEffect(() => { turnsRef.current = turns; }, [turns]);

  // ── Trigger counters ──────────────────────────────────────────────────────────
  const [reflectionTrigger, setReflectionTrigger] = useState(0);
  const [retryTrigger, setRetryTrigger] = useState(0);

  // ── Stable setState wrapper ───────────────────────────────────────────────────
  const setState = useCallback((s: CoachDebriefState) => {
    stateRef.current = s;
    setDebriefState(s);
  }, []);

  // ── Browser speech synthesis (fallback when Sarvam not configured) ────────────
  const {
    isSupported: ttsSupported,
    isSpeaking: browserSpeaking,
    voiceWarning,
    speak: browserSpeak,
    cancel: cancelBrowserSpeech,
  } = useBrowserSpeechSynthesis({ language: languageCode, gender: 'MALE', rate: 0.95 });

  // ── Speech recognition ────────────────────────────────────────────────────────
  const handlePartialTranscript = useCallback((text: string) => {
    setPartialTranscript(text);
  }, []);

  const handleFinalTranscript = useCallback((text: string) => {
    setPartialTranscript('');
    setTextInput(text);

    if (stateRef.current === 'LISTENING') {
      pendingReflectionRef.current = text;
      setReflectionTrigger(n => n + 1);
    } else if (stateRef.current === 'RETRY_LISTENING') {
      pendingRetryRef.current = text;
      setRetryTrigger(n => n + 1);
    }
  }, []);

  const handleSpeechError = useCallback((msg: string) => {
    setError(msg);
  }, []);

  const {
    startListening: srStart,
    stopListening: srStop,
    isListening: srListening,
    isSupported: srSupported,
    requestPermission,
    clearDedup,
  } = useBrowserSpeechRecognition({
    language: languageCode,
    onPartialTranscript: handlePartialTranscript,
    onFinalTranscript: handleFinalTranscript,
    onError: handleSpeechError,
    enabled: true,
  });

  // ── Core coach speak helper ───────────────────────────────────────────────────
  // Stops mic → plays audio → caller sets next state + restarts mic.
  //
  // When a turnId is provided, the backend TTS endpoint is always used — it resolves
  // the Sarvam voice from the stored debrief profile (or from session language + gender
  // for legacy debriefs with no stored profile).
  //
  // Falls back to browser TTS only when there is no stored turn ID (e.g. inline
  // retry prompts that are never persisted as coach debrief turns).
  const coachSpeak = useCallback(async (
    text: string,
    turnId?: string,
  ): Promise<void> => {
    srStop();
    recognitionShouldRestartRef.current = false;
    setState('COACH_SPEAKING');
    setIsCoachSpeaking(true);
    setTtsError(null);

    const d = debriefRef.current;

    if (turnId && d) {
      try {
        await playDebriefTts({
          debriefId: d.id,
          turnId,
          onPlayStart: () => setIsCoachSpeaking(true),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice playback failed.';
        setTtsError(msg);
        // Non-fatal: text remains visible; user can Retry Voice or type their reply.
        if (process.env.NODE_ENV === 'development') {
          console.warn('[COACH-TTS] backend TTS failed, text remains visible:', err);
        }
      } finally {
        setIsCoachSpeaking(false);
      }
      return;
    }

    // No stored turn ID — use browser speech synthesis as fallback.
    try {
      await browserSpeak(text);
    } catch {
      // non-fatal
    } finally {
      setIsCoachSpeaking(false);
    }
  }, [srStop, setState, browserSpeak]);

  // ── Start debrief ─────────────────────────────────────────────────────────────
  // silent=true loads data without playing audio — used on step 1 to pre-populate
  // performance data while the user reviews scores before starting the conversation.
  const startDebrief = useCallback(async (opts?: { silent?: boolean }) => {
    if (debriefStartedRef.current) return;
    debriefStartedRef.current = true;
    setState('LOADING');
    setError(null);
    setTtsError(null);
    try {
      await requestPermission();
      const res = await rolePlayApi.createOrGetDebrief(sessionId);
      const data = res.data as CoachDebriefSession;
      debriefRef.current = data;
      setDebrief(data);
      setTurns(data.turns);
      turnsRef.current = data.turns;
      setWeakTurns(data.weakTurns);
      setSelectedWeakTurn(data.selectedWeakTurn);
      selectedWeakTurnRef.current = data.selectedWeakTurn;
      setLatestRetry(data.latestRetry);

      setState('READY');

      if (opts?.silent) return; // Caller will invoke beginCoaching() when ready

      const opening = data.turns.find(
        t => t.turnType === 'COACH_OPENING' && t.speaker === 'COACH',
      );
      if (opening) {
        await coachSpeak(opening.text, opening.id);
        setState('LISTENING');
        clearDedup();
        recognitionShouldRestartRef.current = true;
        srStart();
      }
    } catch (err) {
      debriefStartedRef.current = false;
      const msg = extractMessage(err);
      setError(msg);
      setState('FAILED');
      onError?.(msg);
    }
  }, [sessionId, requestPermission, coachSpeak, srStart, clearDedup, onError, setState]);

  // ── Begin coaching conversation ───────────────────────────────────────────────
  // Called after startDebrief({ silent: true }) when the user explicitly clicks
  // "Start Review Conversation". Plays the opening only for fresh sessions;
  // returning users get the appropriate state restored without replay.
  const beginCoaching = useCallback(async () => {
    if (coachingBegunRef.current) return;
    coachingBegunRef.current = true;

    const currentTurns = turnsRef.current;
    const d = debriefRef.current;
    const hasEmployeeTurns = currentTurns.some(t => t.speaker === 'EMPLOYEE');
    const opening = currentTurns.find(
      t => t.turnType === 'COACH_OPENING' && t.speaker === 'COACH',
    );

    // Fresh session: play the opening coach message
    if (!hasEmployeeTurns && opening) {
      await coachSpeak(opening.text, opening.id);
    }

    // Restore appropriate UI state from backend stage
    const stage = d?.currentStage;
    const status = d?.status;
    const hasRetry = d?.latestRetry != null;

    if (status === 'COMPLETED' || stage === 'COMPLETED') {
      setState('COMPLETED');
    } else if (hasRetry || (stage != null && ['COMPARISON', 'NEXT_ACTION', 'RETRY_SCORING'].includes(stage))) {
      setState('COMPARISON_READY');
    } else if (stage != null && ['RETRY_PREPARATION', 'RETRY'].includes(stage)) {
      setState('RETRY_READY');
    } else {
      setState('LISTENING');
      clearDedup();
      recognitionShouldRestartRef.current = true;
      srStart();
    }
  }, [coachSpeak, setState, clearDedup, srStart]);

  // ── Submit reflection ─────────────────────────────────────────────────────────
  const submitReflection = useCallback(async (text: string, requestedCategory?: string) => {
    if (!debriefRef.current) return;
    srStop();
    recognitionShouldRestartRef.current = false;
    setState('ANALYSING');
    setPartialTranscript('');
    try {
      const res = await rolePlayApi.submitReflection(debriefRef.current.id, {
        text,
        requestedCategory: requestedCategory ?? undefined,
        source: 'BROWSER_SPEECH_RECOGNITION',
        idempotencyKey: generateKey(),
      });
      const newTurns = res.data as DebriefTurnItem[];
      setTurns(prev => {
        const ids = new Set(prev.map(t => t.id));
        return [...prev, ...newTurns.filter(t => !ids.has(t.id))];
      });
      const coachTurn = newTurns.find(t => t.speaker === 'COACH');
      if (coachTurn) {
        await coachSpeak(coachTurn.text, coachTurn.id);
      }
      setState('LISTENING');
      clearDedup();
      recognitionShouldRestartRef.current = true;
      srStart();
    } catch (err) {
      const msg = extractMessage(err);
      setError(msg);
      setState('LISTENING');
      onError?.(msg);
    }
  }, [srStop, coachSpeak, srStart, clearDedup, onError, setState]);

  useEffect(() => {
    if (reflectionTrigger === 0) return;
    const text = pendingReflectionRef.current;
    pendingReflectionRef.current = '';
    if (text.trim()) submitReflection(text.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reflectionTrigger]);

  // ── Submit retry ──────────────────────────────────────────────────────────────
  const submitRetry = useCallback(async (text: string) => {
    const weakTurn = selectedWeakTurnRef.current;
    if (!debriefRef.current || !weakTurn) return;
    srStop();
    recognitionShouldRestartRef.current = false;
    setState('SCORING_RETRY');
    try {
      const res = await rolePlayApi.submitRetry(debriefRef.current.id, {
        originalRoleplayTurnId: weakTurn.turnId,
        improvedResponse: text,
        idempotencyKey: generateKey(),
      });
      const attempt = res.data as RetryAttempt;
      setLatestRetry(attempt);
      const debriefRes = await rolePlayApi.getDebrief(sessionId);
      const updated = debriefRes.data as CoachDebriefSession;
      setTurns(updated.turns);
      // Find the RETRY_FEEDBACK coach turn that was just created
      const feedbackTurn = updated.turns
        .filter(t => t.speaker === 'COACH' && t.turnType === 'RETRY_FEEDBACK')
        .at(-1);
      await coachSpeak(attempt.coachFeedback || 'Well done on the retry!', feedbackTurn?.id);
      setState('COMPARISON_READY');
    } catch (err) {
      const msg = extractMessage(err);
      setError(msg);
      setState('RETRY_READY');
      onError?.(msg);
    }
  }, [sessionId, srStop, coachSpeak, onError, setState]);

  useEffect(() => {
    if (retryTrigger === 0) return;
    const text = pendingRetryRef.current;
    pendingRetryRef.current = '';
    if (text.trim()) submitRetry(text.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTrigger]);

  // ── Start retry ───────────────────────────────────────────────────────────────
  const startRetry = useCallback(() => {
    const weakTurn = selectedWeakTurnRef.current;
    if (!weakTurn) return;
    pendingRetryRef.current = '';
    setTextInput('');
    setState('RETRY_READY');

    const prompt =
      `Now let's practise. Here is the customer's question again: ` +
      `"${weakTurn.customerQuestion}". Please give me your improved response.`;

    // Retry prompts are synthesised inline (no stored turn ID) — browser fallback
    coachSpeak(prompt, undefined).then(() => {
      setState('RETRY_LISTENING');
      clearDedup();
      recognitionShouldRestartRef.current = true;
      srStart();
    });
  }, [coachSpeak, clearDedup, srStart, setState]);

  // ── Complete ──────────────────────────────────────────────────────────────────
  const completeDebrief = useCallback(async () => {
    if (!debriefRef.current) return;
    srStop();
    cancelBrowserSpeech();
    abortCurrentTts();
    recognitionShouldRestartRef.current = false;
    setState('COMPLETING');
    try {
      const res = await rolePlayApi.completeDebrief(debriefRef.current.id);
      const updated = res.data as CoachDebriefSession;
      setDebrief(updated);
      setTurns(updated.turns);
      setState('COMPLETED');
    } catch {
      setState('COMPLETED');
    }
  }, [srStop, cancelBrowserSpeech, setState]);

  // ── Pause / Resume ────────────────────────────────────────────────────────────
  const pauseDebrief = useCallback(() => {
    srStop();
    cancelBrowserSpeech();
    abortCurrentTts();
    recognitionShouldRestartRef.current = false;
    setIsCoachSpeaking(false);
    setState('PAUSED');
  }, [srStop, cancelBrowserSpeech, setState]);

  const resumeDebrief = useCallback(() => {
    setState('LISTENING');
    clearDedup();
    recognitionShouldRestartRef.current = true;
    srStart();
  }, [clearDedup, srStart, setState]);

  // ── Weak turn selection ───────────────────────────────────────────────────────
  const selectWeakTurn = useCallback((turn: WeakTurnItem) => {
    selectedWeakTurnRef.current = turn;
    setSelectedWeakTurn(turn);
    setLatestRetry(null);
    setState('LISTENING');
  }, [setState]);

  // ── Ask about a specific category score ──────────────────────────────────────
  const askAboutScore = useCallback(async (categoryName: string) => {
    const question = `Coach, can you explain my score for ${categoryName}? What did I do well and what should I improve?`;
    // Pass categoryName as a structured field so the backend classifies it deterministically
    // rather than relying solely on the natural-language question text.
    await submitReflection(question, categoryName);
  }, [submitReflection]);

  // ── Replay last coach message ─────────────────────────────────────────────────
  // Uses the stored turn ID when Sarvam is active (same text, same voice, no LLM call).
  const replayLastCoachMessage = useCallback(() => {
    const coachTurns = turns.filter(t => t.speaker === 'COACH');
    if (coachTurns.length === 0) return;
    const lastTurn = coachTurns[coachTurns.length - 1];
    coachSpeak(lastTurn.text, lastTurn.id);
  }, [turns, coachSpeak]);

  const clearTtsError = useCallback(() => setTtsError(null), []);

  // ── Voice label for UI display ────────────────────────────────────────────────
  const coachVoiceLabel = buildVoiceLabel(
    debrief?.coachVoiceProvider ?? null,
    debrief?.coachVoiceSpeaker ?? null,
    debrief?.coachVoiceLanguage ?? null,
  );

  // ── Cleanup on unmount ────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      srStop();
      cancelBrowserSpeech();
      abortCurrentTts();
    };
  }, [srStop, cancelBrowserSpeech]);

  return {
    debriefState,
    debrief,
    turns,
    weakTurns,
    selectedWeakTurn,
    latestRetry,
    partialTranscript,
    isCoachSpeaking: isCoachSpeaking || browserSpeaking,
    isListening: srListening,
    voiceSupported: (ttsSupported || debrief != null) && srSupported,
    voiceWarning,
    coachVoiceLabel,
    startDebrief,
    beginCoaching,
    submitReflection,
    askAboutScore,
    startRetry,
    submitRetry,
    completeDebrief,
    pauseDebrief,
    resumeDebrief,
    selectWeakTurn,
    replayLastCoachMessage,
    setTextInput,
    textInput,
    error,
    ttsError,
    clearTtsError,
  };
}
