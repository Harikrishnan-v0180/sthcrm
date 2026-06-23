'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechRecognitionState =
  | 'idle'
  | 'listening'
  | 'speaking'
  | 'error'
  | 'unsupported'
  | 'permission-denied';

export interface UseBrowserSpeechRecognitionOptions {
  language?: string;
  onPartialTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  onError?: (error: string) => void;
  enabled?: boolean;
}

export interface UseBrowserSpeechRecognitionReturn {
  state: SpeechRecognitionState;
  isSupported: boolean;
  isListening: boolean;
  partialTranscript: string;
  startListening: () => void;
  stopListening: () => void;
  clearDedup: () => void;
  requestPermission: () => Promise<boolean>;
}

export function useBrowserSpeechRecognition(
  opts: UseBrowserSpeechRecognitionOptions = {}
): UseBrowserSpeechRecognitionReturn {
  const { language = 'en-IN', onPartialTranscript, onFinalTranscript, onError, enabled = true } =
    opts;

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isStartedRef = useRef(false);
  const intentionalStopRef = useRef(false);
  const [state, setState] = useState<SpeechRecognitionState>('idle');
  const [partialTranscript, setPartialTranscript] = useState('');
  const finalSentRef = useRef<Set<string>>(new Set());

  const isSupported =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition !== undefined || window.webkitSpeechRecognition !== undefined);

  const cleanup = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    rec.onstart = null;
    rec.onspeechstart = null;
    rec.onspeechend = null;
    try {
      rec.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    isStartedRef.current = false;
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported || !enabled) return;
    if (isStartedRef.current) return; // Prevent duplicate start

    cleanup();

    const SpeechRecognitionConstructor =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SpeechRecognitionConstructor) {
      setState('unsupported');
      return;
    }

    const rec = new SpeechRecognitionConstructor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = language;

    rec.onstart = () => {
      setState('listening');
      isStartedRef.current = true;
    };

    rec.onspeechstart = () => {
      setState('speaking');
    };

    rec.onspeechend = () => {
      setState('listening');
    };

    rec.onresult = (event: SpeechRecognitionEvent) => {
      let partial = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          finalText += text;
        } else {
          partial += text;
        }
      }

      if (partial) {
        setPartialTranscript(partial);
        onPartialTranscript?.(partial);
      }

      if (finalText && finalText.trim()) {
        const trimmed = finalText.trim();
        // Deduplicate: don't emit the same final text twice
        if (!finalSentRef.current.has(trimmed)) {
          finalSentRef.current.add(trimmed);
          setPartialTranscript('');
          onFinalTranscript?.(trimmed);
        }
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEvent) => {
      const code = event.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setState('permission-denied');
        onError?.('Microphone permission was denied. Enable microphone access and try again.');
      } else if (code === 'no-speech') {
        // Not a critical error — recognition will restart on its own if continuous
        setState('listening');
      } else if (code === 'audio-capture') {
        setState('error');
        onError?.('Audio capture failed. Please check your microphone.');
      } else if (code === 'language-not-supported') {
        setState('error');
        onError?.(
          `Speech recognition for the selected language is unavailable in this browser. ` +
          `Use Chrome or type your response using the text input below.`
        );
      } else if (code === 'network') {
        setState('error');
        onError?.(
          'Speech recognition requires an internet connection. Check your network and try again.'
        );
      } else if (code === 'aborted') {
        // Normal stop — ignore
        setState('idle');
      } else {
        setState('error');
        onError?.(`Speech recognition error: ${code}. Use the text input below if this persists.`);
      }
    };

    rec.onend = () => {
      isStartedRef.current = false;
      if (intentionalStopRef.current) {
        intentionalStopRef.current = false;
        setState('idle');
        return;
      }
      // Unexpected browser-side stop (Chrome stops after ~10s of silence).
      // Auto-restart if the caller still wants us listening.
      setState('idle');
      if (enabled) {
        setTimeout(() => {
          // Only restart if no explicit stop has been requested in the meantime
          if (!intentionalStopRef.current && !isStartedRef.current) {
            startListening();
          }
        }, 350);
      }
    };

    recognitionRef.current = rec;

    try {
      rec.start();
    } catch {
      setState('error');
      onError?.('Could not start speech recognition.');
    }
  // `state` intentionally excluded — it is not read inside the function body;
  // including it would recreate startListening on every recognition state change
  // causing the onEnd auto-restart to capture stale closures.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupported, enabled, language, cleanup, onPartialTranscript, onFinalTranscript, onError]);

  const stopListening = useCallback(() => {
    intentionalStopRef.current = true;
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      // ignore
    }
    isStartedRef.current = false;
    setState('idle');
    setPartialTranscript('');
  }, []);

  const clearDedup = useCallback(() => {
    finalSentRef.current = new Set();
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return true;
    } catch {
      setState('permission-denied');
      return false;
    }
  }, [isSupported]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Reset dedup set when language changes
  useEffect(() => {
    finalSentRef.current = new Set();
  }, [language]);

  if (!isSupported) {
    return {
      state: 'unsupported',
      isSupported: false,
      isListening: false,
      partialTranscript: '',
      startListening: () => {},
      stopListening: () => {},
      clearDedup: () => {},
      requestPermission: async () => false,
    };
  }

  return {
    state,
    isSupported,
    isListening: state === 'listening' || state === 'speaking',
    partialTranscript,
    startListening,
    stopListening,
    clearDedup,
    requestPermission,
  };
}
