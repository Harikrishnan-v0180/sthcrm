'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Mic,
  Square,
  Loader2,
  User,
  Trophy,
  BarChart3,
  AlertCircle,
  X,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface Message {
  sender: 'user' | 'ai';
  text: string;
}

interface AnalysisData {
  score: number;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
}

interface LiveVoiceMentorProps {
  scenarioPrompt: string;
  scenarioTitle: string;
  onClose: () => void;
}

export function LiveVoiceMentor({ scenarioPrompt, scenarioTitle, onClose }: LiveVoiceMentorProps) {
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>(
    'disconnected',
  );
  const [isRecording, setIsRecording] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // ── Hoisted helper: stable across renders; eslint-disable needed because
  //    React Compiler sees `const` before usage, but here it is deliberately
  //    kept as an arrow for ref-based patterns.

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      }
      setIsRecording(false);
    }
  };

  const connectWs = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    // Close any existing non-open socket before creating a new one to prevent leaks
    if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setWsStatus('connecting');
    const wsUrl =
      process.env.NEXT_PUBLIC_SPEED_AI_WS_URL?.replace('/ws', '/ws/mentor') ||
      'ws://127.0.0.1:8000/ws/mentor';
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setWsStatus('connected');
      const token =
        typeof window !== 'undefined' ? (localStorage.getItem('accessToken') ?? '') : '';
      ws.send(JSON.stringify({ type: 'init', token, scenario: scenarioPrompt }));
      toast.success('Voice connection established');
    };

    ws.onmessage = async (e) => {
      const data = JSON.parse(e.data);
      if (data.type === 'transcript') {
        setMessages((prev) => [...prev, { sender: data.sender, text: data.text }]);
        if (data.sender === 'ai') setIsAiThinking(false);
      } else if (data.type === 'audio') {
        // Play AI audio
        try {
          const audioSrc = `data:audio/mp3;base64,${data.data}`;
          const audio = new Audio(audioSrc);
          await audio.play();
        } catch (err) {
          console.error('Audio playback failed', err);
        }
      } else if (data.type === 'analysis') {
        setAnalysis(data.data);
        setIsAiThinking(false);
      } else if (data.type === 'error') {
        toast.error(data.message);
        setIsAiThinking(false);
      }
    };

    ws.onclose = () => {
      setWsStatus('disconnected');
      setIsRecording(false);
    };

    wsRef.current = ws;
  };

  useEffect(() => {
    connectWs();
    return () => {
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startRecording = async () => {
    if (wsStatus !== 'connected') connectWs();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64data = reader.result?.toString();
          if (wsRef.current?.readyState === WebSocket.OPEN && base64data) {
            setIsAiThinking(true);
            wsRef.current.send(JSON.stringify({ type: 'audio', data: base64data }));
          }
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      toast.error('Microphone access denied');
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
    }
  };

  const getAnalysis = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      setIsAiThinking(true);
      wsRef.current.send(JSON.stringify({ type: 'analyze' }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="animate-in zoom-in-95 flex h-[85vh] w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl duration-200">
        {/* Left: Chat & Controls */}
        <div className="flex min-w-0 flex-[2] flex-col border-r border-slate-200">
          <div className="flex shrink-0 items-center justify-between border-b bg-slate-50 px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200">
                  Live Voice Mode
                </Badge>
                {wsStatus === 'connected' ? (
                  <Badge
                    variant="outline"
                    className="animate-pulse border-green-200 bg-green-50 text-green-700"
                  >
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                    Connecting...
                  </Badge>
                )}
              </div>
              <h2 className="font-display mt-1 text-xl font-semibold">
                Role-Play: {scenarioTitle}
              </h2>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                disconnect();
                onClose();
              }}
              className="rounded-full"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="relative flex flex-1 flex-col overflow-hidden bg-slate-50/30">
            <div className="flex-1 overflow-y-auto p-6" ref={scrollRef}>
              {messages.length === 0 && wsStatus === 'connected' && (
                <div className="flex h-full flex-col items-center justify-center space-y-6 py-20 text-slate-400">
                  <div className="bg-brand-50 rounded-full p-6">
                    <Mic className="text-brand-600 size-12" />
                  </div>
                  <div className="space-y-2 text-center">
                    <h3 className="text-lg font-medium text-slate-900">AI Mentor is Ready</h3>
                    <p>
                      Hold the microphone button below to start speaking.
                      <br />
                      The AI will listen and reply with a voice.
                    </p>
                  </div>
                </div>
              )}

              <div className="mx-auto max-w-3xl space-y-6">
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`flex gap-4 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-full shadow-sm ${m.sender === 'ai' ? 'from-brand-500 to-brand-700 bg-gradient-to-br text-white' : 'bg-slate-800 text-white'}`}
                    >
                      {m.sender === 'ai' ? <Bot className="size-5" /> : <User className="size-5" />}
                    </div>
                    <div
                      className={`max-w-[80%] rounded-2xl px-5 py-3.5 shadow-sm ${m.sender === 'user' ? 'rounded-tr-sm bg-slate-900 text-white' : 'rounded-tl-sm border border-slate-100 bg-white text-slate-900'}`}
                    >
                      <p className="text-[15px] leading-relaxed">{m.text}</p>
                    </div>
                  </div>
                ))}

                {isAiThinking && (
                  <div className="flex gap-4">
                    <div className="from-brand-500 to-brand-700 flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-sm">
                      <Bot className="size-5" />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-slate-100 bg-white px-5 py-4 shadow-sm">
                      <div className="bg-brand-400 size-2 animate-bounce rounded-full" />
                      <div className="bg-brand-400 size-2 animate-bounce rounded-full delay-75" />
                      <div className="bg-brand-400 size-2 animate-bounce rounded-full delay-150" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 flex shrink-0 items-center justify-center gap-6 border-t bg-white p-6 shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
              {wsStatus === 'connected' ? (
                <div className="flex flex-col items-center gap-3">
                  <Button
                    size="lg"
                    className={`size-20 rounded-full shadow-xl transition-all duration-300 ${isRecording ? 'scale-110 bg-slate-900 shadow-neutral-900/20 hover:bg-slate-800' : 'bg-rose-600 shadow-rose-600/20 hover:bg-rose-700'}`}
                    onMouseDown={startRecording}
                    onMouseUp={stopRecording}
                    onMouseLeave={stopRecording}
                    onTouchStart={startRecording}
                    onTouchEnd={stopRecording}
                    disabled={isAiThinking}
                  >
                    {isRecording ? (
                      <Square className="size-8 fill-white text-white" />
                    ) : (
                      <Mic className="size-8 text-white" />
                    )}
                  </Button>
                  <div
                    className={`text-sm font-medium transition-colors ${isRecording ? 'text-rose-600' : 'text-slate-500'}`}
                  >
                    {isRecording ? 'Listening... Release to Send' : 'Hold to Speak'}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400">
                  <Loader2 className="size-5 animate-spin" />
                  <span>Connecting to voice server...</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Analysis */}
        <div className="flex min-w-0 flex-1 flex-col bg-slate-50">
          <div className="shrink-0 border-b border-slate-200 bg-white px-6 py-4">
            <CardTitle className="flex items-center gap-2 text-base text-slate-800">
              <BarChart3 className="size-5 text-indigo-600" />
              Session Analysis
            </CardTitle>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {!analysis ? (
              <div className="flex h-full flex-col items-center justify-center space-y-6 py-20 text-center">
                <div className="rounded-full bg-indigo-50 p-6">
                  <Trophy className="size-12 text-indigo-300" />
                </div>
                <div className="max-w-[250px] space-y-2">
                  <p className="text-base font-semibold text-slate-900">Get Coach Feedback</p>
                  <p className="text-sm text-slate-500">
                    Complete the scenario and request analysis to see your score and coaching tips.
                  </p>
                </div>
                {messages.length > 0 && wsStatus === 'connected' && (
                  <Button
                    onClick={getAnalysis}
                    disabled={isAiThinking}
                    size="lg"
                    className="rounded-full bg-indigo-600 px-8 text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700"
                  >
                    <Sparkles className="mr-2 size-4" />
                    Analyze Session
                  </Button>
                )}
              </div>
            ) : (
              <div className="animate-in fade-in slide-in-from-bottom-4 space-y-8">
                <div className="flex flex-col items-center rounded-2xl bg-indigo-600 p-8 text-white shadow-lg shadow-indigo-600/20">
                  <div className="font-display text-6xl font-bold">{analysis.score}</div>
                  <div className="mt-2 text-sm font-medium tracking-wide text-indigo-100 uppercase">
                    Overall Score
                  </div>
                </div>

                <div className="grid gap-6">
                  <div className="space-y-3 rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <div className="rounded-md bg-green-100 p-1 text-green-700">
                        <Trophy className="size-4" />
                      </div>
                      Strengths
                    </h4>
                    <ul className="space-y-2">
                      {analysis.strengths.map((s, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <span className="mt-0.5 text-lg leading-none text-green-500">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3 rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <div className="rounded-md bg-red-100 p-1 text-red-700">
                        <AlertCircle className="size-4" />
                      </div>
                      Areas to Improve
                    </h4>
                    <ul className="space-y-2">
                      {analysis.weaknesses.map((w, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <span className="mt-0.5 text-lg leading-none text-red-500">•</span> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-brand-50 border-brand-100 rounded-xl border p-5">
                  <p className="text-brand-900 text-sm leading-relaxed">
                    <span className="text-brand-700 mb-2 block text-xs font-semibold tracking-wider uppercase">
                      Coach&apos;s Feedback
                    </span>
                    {analysis.feedback}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
