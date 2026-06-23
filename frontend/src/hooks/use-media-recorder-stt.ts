'use client';

import { useCallback, useRef, useState } from 'react';
import { rolePlayApi } from '@/lib/api/client';

export interface UseMediaRecorderSttOptions {
  languageCode: string;
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
}

export interface UseMediaRecorderSttReturn {
  isRecording: boolean;
  isTranscribing: boolean;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  isSupported: boolean;
}

export function useMediaRecorderStt(
  opts: UseMediaRecorderSttOptions
): UseMediaRecorderSttReturn {
  const { languageCode, onTranscript, onError } = opts;

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined';

  const startRecording = useCallback(async () => {
    if (!isSupported || isRecording) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      // Pick a MIME type the backend can handle
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
            ? 'audio/ogg;codecs=opus'
            : '';

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        chunksRef.current = [];

        if (audioBlob.size < 1000) {
          // Too short to transcribe meaningfully
          return;
        }

        setIsTranscribing(true);
        try {
          const { data } = await rolePlayApi.transcribeAudio(audioBlob, languageCode);
          if (data?.text?.trim()) {
            onTranscript(data.text.trim());
          } else {
            onError?.('No speech detected. Please try again.');
          }
        } catch {
          onError?.('Could not transcribe audio. Please try again or type your response.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      onError?.('Microphone access denied. Please allow microphone access.');
    }
  }, [isSupported, isRecording, languageCode, onTranscript, onError]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.stop();
    setIsRecording(false);
  }, []);

  return { isRecording, isTranscribing, startRecording, stopRecording, isSupported };
}
