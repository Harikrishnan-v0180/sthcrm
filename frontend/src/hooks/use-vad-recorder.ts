'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type VadState = 'idle' | 'listening' | 'speaking' | 'silent' | 'processing';

export interface UseVadRecorderOptions {
  /** Minimum RMS amplitude (0–1) to count as speech. Default: 0.030 */
  speechThreshold?: number;
  /** Milliseconds of silence before stopping. Default: 2000 */
  silenceGapMs?: number;
  /** Minimum recording duration in ms before a blob is forwarded. Default: 1500 */
  minSpeechDurationMs?: number;
  /** Maximum recording length in ms before auto-segment. Default: 30000 */
  maxDurationMs?: number;
  /** Called when the user starts speaking. */
  onSpeechStart?: () => void;
  /** Called with the audio blob when the user stops speaking. */
  onSpeechEnd?: (blob: Blob, durationSeconds: number) => void;
  /** Called on microphone permission error. */
  onPermissionError?: (msg: string) => void;
}

export interface UseVadRecorderReturn {
  state: VadState;
  isSupported: boolean;
  /** Start the VAD+recorder. Resolves when the stream is open. */
  start: () => Promise<void>;
  /** Stop the VAD+recorder and release microphone. */
  stop: () => void;
  /**
   * Force-finish the current recording segment and fire onSpeechEnd immediately,
   * without stopping the VAD. Use for a "done speaking" button.
   */
  finishSpeaking: () => void;
  /** True while the stream is active (including paused-between-utterances). */
  isActive: boolean;
}

const POLL_MS = 60;

function rms(data: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
  return Math.sqrt(sum / data.length);
}

export function useVadRecorder(opts: UseVadRecorderOptions = {}): UseVadRecorderReturn {
  const {
    speechThreshold = 0.030,
    silenceGapMs = 2000,
    minSpeechDurationMs = 1500,
    maxDurationMs = 30_000,
    onSpeechStart,
    onSpeechEnd,
    onPermissionError,
  } = opts;

  const [state, setState] = useState<VadState>('idle');
  const isActiveRef = useRef(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingStartRef = useRef<number>(0);
  const maxDurationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSpeakingRef = useRef(false);
  const stopCallbackRef = useRef(onSpeechEnd);
  stopCallbackRef.current = onSpeechEnd;

  const isSupported =
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    typeof window.AudioContext !== 'undefined';

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current) { clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (maxDurationTimerRef.current) { clearTimeout(maxDurationTimerRef.current); maxDurationTimerRef.current = null; }
  }, []);

  const stopRecorder = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, []);

  const startNewRecorder = useCallback((stream: MediaStream) => {
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunksRef.current = [];
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data?.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      chunksRef.current = [];
      const durationMs = Date.now() - recordingStartRef.current;
      const durationSec = durationMs / 1000;
      // Discard blobs shorter than minSpeechDurationMs — these are echo/noise bursts, not speech
      if (blob.size > 500 && durationMs >= minSpeechDurationMs && isActiveRef.current) {
        setState('processing');
        stopCallbackRef.current?.(blob, durationSec);
      }
      isSpeakingRef.current = false;
    };

    recorder.start();
    recordingStartRef.current = Date.now();

    maxDurationTimerRef.current = setTimeout(() => {
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop();
        // Immediately start a new recorder to capture continuation
        if (isActiveRef.current && streamRef.current) {
          setTimeout(() => {
            if (isActiveRef.current && streamRef.current && isSpeakingRef.current) {
              startNewRecorder(streamRef.current);
            }
          }, 50);
        }
      }
    }, maxDurationMs);
  }, [maxDurationMs]);

  const start = useCallback(async () => {
    if (!isSupported || isActiveRef.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
      streamRef.current = stream;
      isActiveRef.current = true;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.3;
      analyserRef.current = analyser;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      setState('listening');
      isSpeakingRef.current = false;

      const floatBuf = new Float32Array(analyser.frequencyBinCount);

      pollTimerRef.current = setInterval(() => {
        if (!isActiveRef.current) return;
        analyser.getFloatTimeDomainData(floatBuf);
        const level = rms(floatBuf);

        if (level > speechThreshold) {
          // Speech detected
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          if (!isSpeakingRef.current) {
            isSpeakingRef.current = true;
            setState('speaking');
            onSpeechStart?.();
            startNewRecorder(stream);
          }
        } else {
          // Silence detected
          if (isSpeakingRef.current && !silenceTimerRef.current) {
            silenceTimerRef.current = setTimeout(() => {
              silenceTimerRef.current = null;
              if (isSpeakingRef.current && isActiveRef.current) {
                stopRecorder();
              }
            }, silenceGapMs);
          }
        }
      }, POLL_MS);

    } catch {
      onPermissionError?.('Microphone access denied. Please allow microphone access and try again.');
    }
  }, [isSupported, speechThreshold, silenceGapMs, onSpeechStart, onPermissionError, startNewRecorder, stopRecorder]);

  const stop = useCallback(() => {
    isActiveRef.current = false;
    clearTimers();
    stopRecorder();

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    recorderRef.current = null;
    isSpeakingRef.current = false;

    setState('idle');
  }, [clearTimers, stopRecorder]);

  // Stop only the current recording segment, leaving the VAD stream alive.
  // isActiveRef stays true so onstop → onSpeechEnd fires normally.
  const finishSpeaking = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      rec.stop();
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      clearTimers();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [clearTimers]);

  return {
    state,
    isSupported,
    start,
    stop,
    finishSpeaking,
    isActive: isActiveRef.current,
  };
}
