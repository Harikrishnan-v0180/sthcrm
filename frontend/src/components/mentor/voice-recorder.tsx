'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Square } from 'lucide-react';
import { toast } from 'sonner';
import { mentorApi } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface VoiceRecorderProps {
  onTranscription: (text: string) => void;
  disabled?: boolean;
}

function isSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.isSecureContext ||
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );
}

function hasMicrophoneAPI(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

/**
 * Mic button that records audio while held (or click-to-toggle), uploads to
 * /ai/voice/transcribe which calls Whisper, and emits the transcript via
 * onTranscription. Requires HTTPS — falls back to a disabled state on HTTP.
 */
export function VoiceRecorder({ onTranscription, disabled }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [available, setAvailable] = useState(true);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  const MIN_MS = 500;

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setAvailable(isSecureContext() && hasMicrophoneAPI());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    },
    []
  );

  const sendForTranscription = useCallback(
    async (blob: Blob) => {
      setIsProcessing(true);
      try {
        const res = await mentorApi.transcribe(blob);
        const text = res.data?.text?.trim();
        if (text) {
          onTranscription(text);
        } else {
          toast.error('No speech detected — try speaking a bit longer');
        }
      } catch {
        toast.error('Transcription failed. Check your connection.');
      } finally {
        setIsProcessing(false);
      }
    },
    [onTranscription]
  );

  const start = async () => {
    if (disabled || isProcessing) return;
    if (!available) {
      toast.error('Microphone unavailable. HTTPS + browser mic permission required.');
      return;
    }
    try {
      let stream = streamRef.current;
      if (!stream || stream.getTracks().some((t) => t.readyState === 'ended')) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
        });
        streamRef.current = stream;
      }
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const mr = new MediaRecorder(stream, { mimeType: mime });
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        const elapsed = Date.now() - recStartRef.current;
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        chunksRef.current = [];
        if (elapsed < MIN_MS || blob.size < 200) {
          toast.error('Hold the mic a little longer to record');
          return;
        }
        await sendForTranscription(blob);
      };
      mr.start(250);
      mediaRecorderRef.current = mr;
      recStartRef.current = Date.now();
      setIsRecording(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError') {
        toast.error('Microphone access denied. Allow it in browser settings.');
      } else if (name === 'NotFoundError') {
        toast.error('No microphone found.');
      } else {
        toast.error('Could not access microphone.');
      }
    }
  };

  const stop = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  if (!available) {
    return (
      <button
        type="button"
        disabled
        title="Voice requires HTTPS + a microphone"
        className="flex size-9 items-center justify-center rounded-md text-slate-300"
      >
        <MicOff className="size-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={isRecording ? stop : start}
      disabled={disabled || isProcessing}
      aria-label={isRecording ? 'Stop recording' : 'Record voice'}
      title={isRecording ? 'Stop recording' : 'Speak — tap again to stop'}
      className={cn(
        'flex size-9 items-center justify-center rounded-md transition-colors',
        isRecording
          ? 'bg-rose-600 text-white hover:bg-rose-700'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
        (disabled || isProcessing) && 'cursor-not-allowed opacity-50'
      )}
    >
      {isProcessing ? (
        <Loader2 className="size-4 animate-spin" />
      ) : isRecording ? (
        <Square className="size-4" />
      ) : (
        <Mic className="size-4" />
      )}
    </button>
  );
}
