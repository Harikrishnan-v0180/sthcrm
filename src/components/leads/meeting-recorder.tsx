'use client';

import { useState, useRef } from 'react';
import { Mic, Square, Loader2, FileAudio } from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MeetingRecorderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
}

export function MeetingRecorder({ open, onOpenChange, leadId }: MeetingRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const queryClient = useQueryClient();

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = handleStop;
      
      mediaRecorder.start();
      setIsRecording(true);
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      toast.error('Microphone access denied or not available.');
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleStop = async () => {
    const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
    if (audioBlob.size === 0) return;
    
    setIsProcessing(true);
    const formData = new FormData();
    formData.append('file', audioBlob, 'meeting.webm');
    formData.append('leadId', leadId);

    try {
      const token = localStorage.getItem('accessToken');
      // POST to the Python AI server directly
      const wsUrl = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL ?? 'ws://127.0.0.1:8000/ws';
      const httpUrl = wsUrl.replace('ws://', 'http://').replace('wss://', 'https://').replace('/ws', '/api/v1/meetings/process');
      
      const res = await fetch(httpUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Failed to process meeting audio');
      }

      const data = await res.json();
      toast.success('Meeting transcribed & MOM saved successfully!');
      
      // Refresh timeline and notes
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error('Error processing meeting audio');
    } finally {
      setIsProcessing(false);
      setDuration(0);
      chunksRef.current = [];
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <Dialog open={open} onOpenChange={(val) => {
      if (!val && isRecording) stopRecording();
      onOpenChange(val);
    }}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Record Meeting to MOM</DialogTitle>
          <DialogDescription>
            Record your conversation. Speed AI will transcribe it, extract the Minutes of Meeting, and automatically attach it to this lead.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center py-8 space-y-6">
          {isProcessing ? (
            <div className="flex flex-col items-center text-brand-600">
              <Loader2 className="size-12 animate-spin mb-4" />
              <p className="font-medium">AI is extracting MOM...</p>
              <p className="text-sm text-slate-500 mt-1">This may take a few seconds.</p>
            </div>
          ) : (
            <>
              <div className={`text-4xl font-mono tabular-nums ${isRecording ? 'text-rose-600' : 'text-slate-900'}`}>
                {formatTime(duration)}
              </div>
              
              {!isRecording ? (
                <Button 
                  size="lg" 
                  className="rounded-full w-20 h-20 bg-rose-600 hover:bg-rose-700"
                  onClick={startRecording}
                >
                  <Mic className="size-8 text-white" />
                </Button>
              ) : (
                <div className="relative">
                  <div className="absolute -inset-4 bg-rose-100 rounded-full animate-ping opacity-75" />
                  <Button 
                    size="lg" 
                    className="relative rounded-full w-20 h-20 bg-slate-900 hover:bg-slate-800"
                    onClick={stopRecording}
                  >
                    <Square className="size-8 text-white fill-white" />
                  </Button>
                </div>
              )}
              
              <p className="text-sm text-slate-500 font-medium">
                {isRecording ? "Recording in progress..." : "Tap to start recording"}
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
