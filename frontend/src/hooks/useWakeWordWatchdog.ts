import { useEffect, useRef, useState, useCallback } from 'react';

type WakeWordWatchdogResult = {
  isListening: boolean;
  startWatching: () => void;
  stopWatching: () => void;
};

export function useWakeWordWatchdog(
  wakeWords: string[],
  onWakeWordDetected: (transcript: string) => void
): WakeWordWatchdogResult {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const isIntentionallyStopped = useRef(true);
  const fatalErrorRef = useRef(false);
  const onDetectedRef = useRef(onWakeWordDetected);
  useEffect(() => { onDetectedRef.current = onWakeWordDetected; }, [onWakeWordDetected]);

  const wakeWordsRef = useRef(wakeWords);
  useEffect(() => { wakeWordsRef.current = wakeWords; }, [wakeWords]);

  const restartTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reArmTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Stable — reads wakeWords and onDetected from refs so it never needs to change
  const startWatching = useCallback(() => {
    if (typeof window === 'undefined') return;
    fatalErrorRef.current = false;
    isIntentionallyStopped.current = false;

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      console.warn('[WakeWord] Web Speech API not supported');
      fatalErrorRef.current = true;
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {}
    }

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onstart = () => {
      console.log('[WakeWord] Listening started');
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        currentTranscript += event.results[i][0].transcript;
      }
      currentTranscript = currentTranscript.toLowerCase();

      const detected = wakeWordsRef.current.some((kw) => currentTranscript.includes(kw.toLowerCase()));
      if (detected) {
        console.log('[WakeWord] Detected:', currentTranscript);
        isIntentionallyStopped.current = true;
        try {
          recognition.abort();
        } catch (e) {}

        // Call the latest callback via ref to avoid stale closures
        onDetectedRef.current(currentTranscript);
        // NO auto re-arm — caller manages re-arming via startWatching()
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        console.warn('[WakeWord] Mic permission denied — will retry on next manual start');
        fatalErrorRef.current = true;
        return;
      }
      // 'network' is transient (remote STT service blip) — onend will auto-restart
      if (event.error !== 'no-speech' && event.error !== 'aborted' && event.error !== 'network') {
        console.error('[WakeWord] Error:', event.error);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (!isIntentionallyStopped.current && !fatalErrorRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          if (!isIntentionallyStopped.current && !fatalErrorRef.current) {
            startWatching();
          }
        }, 100);
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
    } catch (e) {
      console.error('[WakeWord] Failed to start SpeechRecognition', e);
    }
  }, []);

  const stopWatching = useCallback(() => {
    isIntentionallyStopped.current = true;
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    if (reArmTimerRef.current) clearTimeout(reArmTimerRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopWatching();
    };
  }, [stopWatching]);

  return { isListening, startWatching, stopWatching };
}
