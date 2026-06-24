'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { rolePlayApi } from '@/lib/api/client';
import type {
  RolePlaySession,
  RolePlayTurnItem,
  TurnPairResponse,
  AvatarGender,
  CustomerEmotion,
} from '@/lib/api/types';
import { useVadRecorder } from './use-vad-recorder';
import { playBackendTts, abortCurrentTts } from '@/lib/roleplay/tts';

// ── State machine ────────────────────────────────────────────────────────────

export type SessionPhase =
  | 'CREATED'
  | 'INITIALISING'
  | 'LISTENING'
  | 'EMPLOYEE_SPEAKING'
  | 'STT_PROCESSING'
  | 'AI_GENERATING'
  | 'AI_AUDIO_LOADING'
  | 'AI_SPEAKING'
  | 'RECOVERABLE_ERROR'
  | 'PAUSED'
  | 'COMPLETING'
  | 'COMPLETED'
  | 'FAILED';

export interface UseRolePlaySessionOptions {
  sessionId: string;
  language: string;
  avatarGender: AvatarGender;
  conversationStartMode: 'AI_STARTS' | 'EMPLOYEE_STARTS';
}

export interface UseRolePlaySessionReturn {
  phase: SessionPhase;
  turns: RolePlayTurnItem[];
  partialTranscript: string;
  currentEmotion: CustomerEmotion | null;
  isMuted: boolean;
  error: string | null;
  ttsError: string | null;
  voiceWarning: string | null;
  isSpeechSupported: boolean;
  selectedVoiceLabel: string | null;

  startSession: () => Promise<void>;
  pauseSession: () => void;
  resumeSession: () => void;
  completeSession: () => Promise<void>;
  toggleMute: () => void;
  finishMyTurn: () => void;
  submitTextTurn: (text: string, source?: 'TYPED_FALLBACK' | 'MEDIA_RECORDER_STT') => void;
  retryVoice: () => void;
  retryStart: () => void;
  dismissError: () => void;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useRolePlaySession(
  opts: UseRolePlaySessionOptions
): UseRolePlaySessionReturn {
  const { sessionId, language, avatarGender, conversationStartMode } = opts;

  const [phase, setPhase] = useState<SessionPhase>('CREATED');
  const [turns, setTurns] = useState<RolePlayTurnItem[]>([]);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [currentEmotion, setCurrentEmotion] = useState<CustomerEmotion | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const phaseRef = useRef<SessionPhase>('CREATED');
  const processingRef = useRef(false);
  const completingRef = useRef(false);
  const partialTranscriptRef = useRef('');
  const lastAiTurnRef = useRef<{ id: string; text: string } | null>(null);
  const isMutedRef = useRef(false);

  const setPhaseSync = useCallback((p: SessionPhase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  // Keep isMuted ref in sync
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  // ── VAD recorder ───────────────────────────────────────────────────────────

  const vad = useVadRecorder({
    speechThreshold: 0.085,   // raised: 0.030 was triggering on ambient noise / AC hum
    silenceGapMs: 3500,       // raised: more time for natural pauses mid-sentence
    minSpeechDurationMs: 2500, // raised: discard short noise bursts < 2.5 s
    maxDurationMs: 30_000,

    onSpeechStart: () => {
      const p = phaseRef.current;
      if (p === 'LISTENING' && !isMutedRef.current) {
        setPhaseSync('EMPLOYEE_SPEAKING');
        partialTranscriptRef.current = '';
        setPartialTranscript('');
      }
    },

    onSpeechEnd: (blob, _duration) => {
      const p = phaseRef.current;
      if ((p !== 'EMPLOYEE_SPEAKING' && p !== 'LISTENING') || isMutedRef.current) {
        return;
      }
      // Transition to STT_PROCESSING
      setPhaseSync('STT_PROCESSING');
      partialTranscriptRef.current = '';
      setPartialTranscript('');

      const key = `${sessionId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      rolePlayApi.sessionStt(sessionId, blob, language, key)
        .then(({ data }) => {
          if (data.accepted && data.text) {
            handleFinalTranscript(data.text);
          } else {
            // Empty transcript — return to listening
            setPhaseSync('LISTENING');
          }
        })
        .catch(() => {
          setError('Could not transcribe your speech. Please try again or type your response.');
          setPhaseSync('RECOVERABLE_ERROR');
        });
    },

    onPermissionError: (msg) => {
      setError(msg);
      setPhaseSync('FAILED');
    },
  });

  // ── Speak AI turn ──────────────────────────────────────────────────────────

  const speakAiTurn = useCallback(
    async (turn: { id: string; text: string }, onPlayStart?: () => void): Promise<void> => {
      if (isMutedRef.current) return;
      // Don't touch phase if session is winding down — keeps COMPLETING guard intact
      if (phaseRef.current === 'COMPLETING' || phaseRef.current === 'COMPLETED') return;
      setPhaseSync('AI_AUDIO_LOADING');
      await playBackendTts({ sessionId, turnId: turn.id, onPlayStart });
    },
    [sessionId, setPhaseSync],
  );

  // ── Process employee turn (after transcript confirmed) ─────────────────────

  const handleFinalTranscript = useCallback(
    async (text: string) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setPhaseSync('AI_GENERATING');

      try {
        const key = `${sessionId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const { data } = await rolePlayApi.submitTurn(sessionId, {
          text,
          language,
          source: 'BROWSER_SPEECH_RECOGNITION',
          idempotencyKey: key,
        });

        const pair = data as TurnPairResponse;

        // Add employee turn immediately — confirms what was submitted
        if (pair.employeeTurn) {
          setTurns((prev) => {
            if (prev.some((t) => t.id === pair.employeeTurn!.id)) return prev;
            return [...prev, pair.employeeTurn!].sort(
              (a, b) => a.sequenceNumber - b.sequenceNumber,
            );
          });
        }

        if (pair.customerTurn) {
          if (pair.customerTurn.customerEmotion) {
            setCurrentEmotion(pair.customerTurn.customerEmotion);
          }
          lastAiTurnRef.current = { id: pair.customerTurn.id, text: pair.customerTurn.text };

          if (!isMutedRef.current) {
            // Add AI turn to transcript exactly when the audio element fires `playing`.
            // This synchronises the visible text with the moment sound actually begins.
            let aiTurnShown = false;
            const showAiTurn = () => {
              if (aiTurnShown) return;
              aiTurnShown = true;
              setTurns((prev) => {
                if (prev.some((t) => t.id === pair.customerTurn!.id)) return prev;
                return [...prev, pair.customerTurn!].sort(
                  (a, b) => a.sequenceNumber - b.sequenceNumber,
                );
              });
              // Don't change phase if session is winding down — keeps COMPLETING guard intact
              if (phaseRef.current !== 'COMPLETING' && phaseRef.current !== 'COMPLETED') {
                setPhaseSync('AI_SPEAKING');
              }
            };

            try {
              await speakAiTurn(pair.customerTurn, showAiTurn);
            } catch {
              // TTS failed — still surface the text so conversation isn't lost
              showAiTurn();
              setTtsError('Voice could not be played. The response is available as text.');
              setPhaseSync('RECOVERABLE_ERROR');
              return;
            }
            // Audio ended — crossfade avatar back to listen immediately
            if (phaseRef.current !== 'COMPLETING' && phaseRef.current !== 'COMPLETED') {
              setPhaseSync('AI_GENERATING');
            }
            // Brief pause so speaker echo dies down before VAD opens the mic
            await new Promise<void>((r) => setTimeout(r, 700));
          } else {
            // Muted: no audio to sync with, show text immediately
            setTurns((prev) => {
              if (prev.some((t) => t.id === pair.customerTurn!.id)) return prev;
              return [...prev, pair.customerTurn!].sort(
                (a, b) => a.sequenceNumber - b.sequenceNumber,
              );
            });
          }
        }

        if (
          phaseRef.current !== 'PAUSED' &&
          phaseRef.current !== 'COMPLETING' &&
          phaseRef.current !== 'COMPLETED'
        ) {
          setPhaseSync('LISTENING');
        }
      } catch {
        setError('Failed to process your response. Please try again.');
        setPhaseSync('RECOVERABLE_ERROR');
      } finally {
        processingRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, language, setPhaseSync, speakAiTurn],
  );

  // ── VAD phase gating — stop VAD when mic should be off ────────────────────

  useEffect(() => {
    const shouldListen =
      (phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING') && !isMuted;

    if (shouldListen && !vad.isActive) {
      vad.start().catch(() => {});
    } else if (!shouldListen && vad.isActive) {
      vad.stop();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isMuted]);

  // ── Session lifecycle ──────────────────────────────────────────────────────

  const startSession = useCallback(async () => {
    setPhaseSync('INITIALISING');
    setError(null);
    setTtsError(null);

    try {
      try {
        await rolePlayApi.startSession(sessionId);
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status !== 409) throw err;
      }

      if (conversationStartMode === 'AI_STARTS') {
        const { data: openingTurn } = await rolePlayApi.generateOpening(sessionId);
        const turn = openingTurn as RolePlayTurnItem;
        if (turn.customerEmotion) setCurrentEmotion(turn.customerEmotion);
        lastAiTurnRef.current = { id: turn.id, text: turn.text };

        if (!isMutedRef.current) {
          let turnShown = false;
          const showOpeningTurn = () => {
            if (turnShown) return;
            turnShown = true;
            setTurns([turn]);
            setPhaseSync('AI_SPEAKING');
          };
          try {
            await speakAiTurn(turn, showOpeningTurn);
          } catch {
            showOpeningTurn();
            setTtsError('Voice could not be played. The response is available as text.');
            setPhaseSync('RECOVERABLE_ERROR');
            return;
          }
          // Audio ended — crossfade avatar back to listen immediately
          if (phaseRef.current !== 'COMPLETING' && phaseRef.current !== 'COMPLETED') {
            setPhaseSync('AI_GENERATING');
          }
          // Let speaker echo settle before opening the mic
          await new Promise<void>((r) => setTimeout(r, 700));
        } else {
          setTurns([turn]);
        }
      }

      setPhaseSync('LISTENING');
    } catch {
      setError('Failed to start session. Please try again.');
      setPhaseSync('FAILED');
    }
  }, [sessionId, conversationStartMode, setPhaseSync, speakAiTurn]);

  const pauseSession = useCallback(() => {
    vad.stop();
    abortCurrentTts();
    setPhaseSync('PAUSED');
    rolePlayApi.pauseSession(sessionId).catch(() => {});
  }, [vad, sessionId, setPhaseSync]);

  const resumeSession = useCallback(() => {
    setPhaseSync('LISTENING');
    rolePlayApi.resumeSession(sessionId).catch(() => {});
    // VAD will auto-start on next effect run
  }, [sessionId, setPhaseSync]);

  const completeSession = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;
    setPhaseSync('COMPLETING');
    vad.stop();
    abortCurrentTts();

    const deadline = Date.now() + 15_000;
    while (processingRef.current && Date.now() < deadline) {
      await new Promise<void>((r) => setTimeout(r, 100));
    }

    try {
      await rolePlayApi.completeSession(sessionId);
      setPhaseSync('COMPLETED');
    } catch {
      setError('Failed to complete session.');
      setPhaseSync('FAILED');
    }
  }, [vad, sessionId, setPhaseSync]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (next) vad.stop();
      // VAD will auto-start via effect when unmuted in LISTENING phase
      return next;
    });
  }, [vad]);

  const finishMyTurn = useCallback(() => {
    if (phaseRef.current === 'EMPLOYEE_SPEAKING') {
      // Force-stop the recording; onstop fires → onSpeechEnd → STT
      vad.finishSpeaking();
    }
  }, [vad]);

  const submitTextTurn = useCallback(
    (text: string, _source: 'TYPED_FALLBACK' | 'MEDIA_RECORDER_STT' = 'TYPED_FALLBACK') => {
      const trimmed = text.trim();
      if (!trimmed || processingRef.current) return;
      vad.stop();
      partialTranscriptRef.current = '';
      setPartialTranscript('');
      handleFinalTranscript(trimmed);
    },
    [vad, handleFinalTranscript],
  );

  const retryVoice = useCallback(async () => {
    setTtsError(null);
    setError(null);
    const lastTurn = lastAiTurnRef.current;
    if (lastTurn && !isMutedRef.current) {
      setPhaseSync('AI_SPEAKING');
      try {
        await playBackendTts({ sessionId, turnId: lastTurn.id });
      } catch {
        setTtsError('Voice could not be played. Continue using the text below.');
        setPhaseSync('RECOVERABLE_ERROR');
        return;
      }
      if (
        phaseRef.current !== 'PAUSED' &&
        phaseRef.current !== 'COMPLETING' &&
        phaseRef.current !== 'COMPLETED'
      ) {
        setPhaseSync('LISTENING');
      }
    } else {
      setPhaseSync('LISTENING');
    }
  }, [sessionId, setPhaseSync]);

  const retryStart = useCallback(() => {
    vad.stop();
    processingRef.current = false;
    completingRef.current = false;
    lastAiTurnRef.current = null;
    partialTranscriptRef.current = '';
    setPartialTranscript('');
    setTurns([]);
    setError(null);
    setTtsError(null);
    setPhaseSync('CREATED');
  }, [vad, setPhaseSync]);

  const dismissError = useCallback(() => {
    setError(null);
    setTtsError(null);
    const p = phaseRef.current;
    if (p === 'RECOVERABLE_ERROR') {
      setPhaseSync('LISTENING');
    }
  }, [setPhaseSync]);

  // ── Load existing turns on mount ──────────────────────────────────────────

  useEffect(() => {
    rolePlayApi.getSession(sessionId).then(({ data }) => {
      const session = data as RolePlaySession;
      if (session.turns.length > 0) {
        setTurns(session.turns);
        const lastCustomer = [...session.turns]
          .reverse()
          .find((t) => t.speaker === 'CUSTOMER');
        if (lastCustomer?.customerEmotion) setCurrentEmotion(lastCustomer.customerEmotion);
      }
    }).catch(() => {});
  }, [sessionId]);

  // ── Cleanup on unmount — release mic and stop any playing TTS ───────────────

  useEffect(() => {
    return () => {
      vad.stop();
      abortCurrentTts();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    phase,
    turns,
    partialTranscript,
    currentEmotion,
    isMuted,
    error,
    ttsError,
    voiceWarning: null,
    isSpeechSupported: vad.isSupported,
    selectedVoiceLabel: null,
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
  };
}
