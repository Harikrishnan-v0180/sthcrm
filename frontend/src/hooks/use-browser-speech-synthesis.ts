'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AvatarGender = 'MALE' | 'FEMALE';

export interface UseBrowserSpeechSynthesisOptions {
  language?: string;
  gender?: AvatarGender;
  rate?: number;
  pitch?: number;
  volume?: number;
  /**
   * Optional callback to fetch audio from a backend TTS endpoint.
   * Called when no matching browser voice is found for an Indian language.
   * Return null to fall through to utterance.lang-based browser TTS.
   */
  fetchBackendAudio?: (text: string, languageCode: string, gender: string) => Promise<{ buffer: ArrayBuffer; mimeType: string } | null>;
}

export interface UseBrowserSpeechSynthesisReturn {
  isSupported: boolean;
  isSpeaking: boolean;
  selectedVoice: SpeechSynthesisVoice | null;
  voiceWarning: string | null;
  speak: (text: string) => Promise<void>;
  cancel: () => void;
}

// Indian language codes that require non-English voices
const INDIAN_LANGS = new Set(['ta-IN', 'te-IN', 'hi-IN']);
const LANG_NAMES: Record<string, string> = {
  'ta-IN': 'Tamil',
  'te-IN': 'Telugu',
  'hi-IN': 'Hindi',
};

/**
 * Wait up to `ms` ms for Chrome to load network voices (ta-IN / hi-IN / te-IN).
 * Chrome downloads Google network voices asynchronously after page load.
 */
function waitForVoices(ms = 3000): Promise<SpeechSynthesisVoice[]> {
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      resolve(window.speechSynthesis.getVoices());
    }, ms);

    const handler = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length > 0) {
        clearTimeout(timer);
        window.speechSynthesis.removeEventListener('voiceschanged', handler);
        resolve(v);
      }
    };

    window.speechSynthesis.addEventListener('voiceschanged', handler);
  });
}

/** Play an ArrayBuffer as audio; resolves when playback ends (or fails non-fatally). */
function playAudioBuffer(buffer: ArrayBuffer, mimeType = 'audio/mpeg'): Promise<void> {
  return new Promise((resolve) => {
    try {
      const blob = new Blob([buffer], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
      audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
      audio.play().catch(() => resolve()); // autoplay block → non-fatal
    } catch {
      resolve(); // any error is non-fatal
    }
  });
}

export function useBrowserSpeechSynthesis(
  opts: UseBrowserSpeechSynthesisOptions = {}
): UseBrowserSpeechSynthesisReturn {
  const {
    language = 'en-IN',
    gender = 'MALE',
    rate = 1.0,
    pitch = 1.0,
    volume = 1.0,
    fetchBackendAudio,
  } = opts;

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const cancelledRef = useRef(false);

  const isSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Sync voice list whenever Chrome fires voiceschanged
  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        voicesRef.current = available;
        setVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, [isSupported]);

  // Clear warning when language changes
  useEffect(() => {
    setVoiceWarning(null);
  }, [language]);

  const selectedVoice = selectVoice(voices, language, gender);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    if (isSupported) {
      window.speechSynthesis.cancel();
      currentUtteranceRef.current = null;
    }
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback(
    async (text: string): Promise<void> => {
      if (!isSupported) return;

      cancelledRef.current = false;
      window.speechSynthesis.cancel();

      // ── Ensure voices are loaded (critical for Indian language Google voices) ──
      if (voicesRef.current.length === 0) {
        const loaded = await waitForVoices(3000);
        voicesRef.current = loaded;
        setVoices(loaded);
      }

      const langBase = language.split('-')[0].toLowerCase();
      const freshVoices = voicesRef.current;
      const matchedVoice = selectVoice(freshVoices, language, gender);

      // Only assign a voice when it actually speaks the target language.
      // Never force an English voice onto a non-English utterance.
      const voiceForLang =
        matchedVoice && matchedVoice.lang.toLowerCase().startsWith(langBase)
          ? matchedVoice
          : null;

      // ── Backend TTS fallback for Indian languages without a browser voice ──
      if (voiceForLang === null && INDIAN_LANGS.has(language)) {
        const langName = LANG_NAMES[language] ?? language;

        if (fetchBackendAudio) {
          try {
            setIsSpeaking(true);
            const result = await fetchBackendAudio(text, language, gender);
            if (result && result.buffer.byteLength > 0) {
              await playAudioBuffer(result.buffer, result.mimeType);
              setIsSpeaking(false);
              return;
            }
          } catch {
            // fall through to browser TTS
          } finally {
            setIsSpeaking(false);
          }
        }

        // No backend audio — browser will attempt auto-selection via utterance.lang.
        // Show a non-alarming warning; the configured cloud fallback will handle it.
        setVoiceWarning(
          `A ${langName} voice is not available in this browser. ` +
          'Using the configured cloud voice instead.'
        );
      } else {
        setVoiceWarning(null); // voice found — clear any prior warning
      }

      return new Promise<void>((resolve, reject) => {
        if (cancelledRef.current) { resolve(); return; }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language;
        utterance.rate = rate;
        utterance.pitch = pitch;
        utterance.volume = volume;
        if (voiceForLang) utterance.voice = voiceForLang;
        // When voiceForLang is null, Chrome auto-selects via utterance.lang
        // e.g. "Google தமிழ்" for ta-IN if installed

        currentUtteranceRef.current = utterance;
        setIsSpeaking(true);

        utterance.onend = () => {
          setIsSpeaking(false);
          currentUtteranceRef.current = null;
          resolve();
        };

        utterance.onerror = (event) => {
          setIsSpeaking(false);
          currentUtteranceRef.current = null;
          if (event.error === 'interrupted' || event.error === 'canceled') {
            resolve();
          } else {
            reject(new Error(`Speech synthesis error: ${event.error}`));
          }
        };

        window.speechSynthesis.speak(utterance);
      });
    },
    [isSupported, language, gender, rate, pitch, volume, fetchBackendAudio]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (isSupported) window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  return {
    isSupported,
    isSpeaking,
    selectedVoice,
    voiceWarning,
    speak,
    cancel,
  };
}

function selectVoice(
  voices: SpeechSynthesisVoice[],
  language: string,
  gender: AvatarGender
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const langLower = language.toLowerCase();          // e.g. "te-in"
  const langBase  = langLower.split('-')[0];          // e.g. "te"
  const maleKw   = ['male', 'man', 'ravi', 'raj', 'arjun', 'vikram', 'daniel', 'david', 'kumar', 'mohan', 'arvind'];
  const femaleKw = ['female', 'woman', 'priya', 'sunita', 'anita', 'karen', 'samantha', 'lekha', 'veena', 'shruti', 'meera'];
  const genderKw = gender === 'MALE' ? maleKw : femaleKw;

  // 1. Exact lang match + gender name keyword
  const byExactGender = voices.find(
    (v) =>
      v.lang.toLowerCase() === langLower &&
      genderKw.some((k) => v.name.toLowerCase().includes(k)),
  );
  if (byExactGender) return byExactGender;

  // 2. Exact lang match (any gender) — e.g. "te-IN" strict
  const byExact = voices.find((v) => v.lang.toLowerCase() === langLower);
  if (byExact) return byExact;

  // 3. Prefix match + Google (best quality in Chrome)
  const byPrefixGoogle = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith(langBase) &&
      v.name.toLowerCase().includes('google'),
  );
  if (byPrefixGoogle) return byPrefixGoogle;

  // 4. Prefix match + gender name keyword
  const byPrefixGender = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith(langBase) &&
      genderKw.some((k) => v.name.toLowerCase().includes(k)),
  );
  if (byPrefixGender) return byPrefixGender;

  // 5. Any voice whose lang starts with the base code
  const byPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(langBase));
  if (byPrefix) return byPrefix;

  // No match — return null so utterance.lang drives browser auto-selection
  return null;
}
