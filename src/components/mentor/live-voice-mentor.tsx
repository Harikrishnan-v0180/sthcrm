'use client';

import { useState, useRef, useEffect } from 'react';
import { Bot, Mic, Square, Loader2, User, Trophy, BarChart3, AlertCircle, X, Sparkles } from 'lucide-react';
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
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [isRecording, setIsRecording] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    connectWs();
    return () => {
      disconnect();
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const connectWs = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    setWsStatus('connecting');
    const wsUrl = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL?.replace('/ws', '/ws/mentor') || 'ws://127.0.0.1:8000/ws/mentor';
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      setWsStatus('connected');
      ws.send(JSON.stringify({ type: 'init', scenario: scenarioPrompt }));
      toast.success('Voice connection established');
    };
    
    ws.onmessage = async (e) => {
      const data = JSON.parse(e.data);
      if (data.type === 'transcript') {
        setMessages(prev => [...prev, { sender: data.sender, text: data.text }]);
        if (data.sender === 'ai') setIsAiThinking(false);
      } else if (data.type === 'audio') {
        // Play AI audio
        try {
          const audioSrc = `data:audio/mp3;base64,${data.data}`;
          const audio = new Audio(audioSrc);
          await audio.play();
        } catch (err) {
          console.error("Audio playback failed", err);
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
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
    }
  };

  const getAnalysis = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      setIsAiThinking(true);
      wsRef.current.send(JSON.stringify({ type: 'analyze' }));
    }
  };

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      stopRecording();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[85vh] flex overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Left: Chat & Controls */}
        <div className="flex-[2] flex flex-col min-w-0 border-r border-slate-200">
          <div className="py-4 px-6 border-b bg-slate-50 flex items-center justify-between shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200">Live Voice Mode</Badge>
                {wsStatus === 'connected' ? (
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 animate-pulse">Connected</Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Connecting...</Badge>
                )}
              </div>
              <h2 className="text-xl font-display font-semibold mt-1">Role-Play: {scenarioTitle}</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={() => { disconnect(); onClose(); }} className="rounded-full">
              <X className="size-5" />
            </Button>
          </div>
          
          <div className="flex-1 overflow-hidden flex flex-col relative bg-slate-50/30">
            <div className="flex-1 p-6 overflow-y-auto" ref={scrollRef}>
              {messages.length === 0 && wsStatus === 'connected' && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-6 py-20">
                  <div className="bg-brand-50 p-6 rounded-full">
                    <Mic className="size-12 text-brand-600" />
                  </div>
                  <div className="text-center space-y-2">
                    <h3 className="text-lg font-medium text-slate-900">AI Mentor is Ready</h3>
                    <p>Hold the microphone button below to start speaking.<br/>The AI will listen and reply with a voice.</p>
                  </div>
                </div>
              )}
              
              <div className="space-y-6 max-w-3xl mx-auto">
                {messages.map((m, i) => (
                  <div key={i} className={`flex gap-4 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`size-10 rounded-full flex items-center justify-center shrink-0 shadow-sm ${m.sender === 'ai' ? 'bg-gradient-to-br from-brand-500 to-brand-700 text-white' : 'bg-slate-800 text-white'}`}>
                      {m.sender === 'ai' ? <Bot className="size-5" /> : <User className="size-5" />}
                    </div>
                    <div className={`px-5 py-3.5 rounded-2xl shadow-sm max-w-[80%] ${m.sender === 'user' ? 'bg-slate-900 text-white rounded-tr-sm' : 'bg-white border border-slate-100 text-slate-900 rounded-tl-sm'}`}>
                      <p className="text-[15px] leading-relaxed">{m.text}</p>
                    </div>
                  </div>
                ))}
                
                {isAiThinking && (
                  <div className="flex gap-4">
                    <div className="size-10 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Bot className="size-5" />
                    </div>
                    <div className="px-5 py-4 rounded-2xl bg-white border border-slate-100 rounded-tl-sm flex items-center gap-1.5 shadow-sm">
                      <div className="size-2 bg-brand-400 rounded-full animate-bounce" />
                      <div className="size-2 bg-brand-400 rounded-full animate-bounce delay-75" />
                      <div className="size-2 bg-brand-400 rounded-full animate-bounce delay-150" />
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-6 border-t bg-white flex justify-center items-center gap-6 shrink-0 relative z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
              {wsStatus === 'connected' ? (
                <div className="flex flex-col items-center gap-3">
                  <Button
                    size="lg"
                    className={`rounded-full size-20 shadow-xl transition-all duration-300 ${isRecording ? 'bg-slate-900 hover:bg-slate-800 scale-110 shadow-neutral-900/20' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'}`}
                    onMouseDown={startRecording}
                    onMouseUp={stopRecording}
                    onMouseLeave={stopRecording}
                    onTouchStart={startRecording}
                    onTouchEnd={stopRecording}
                    disabled={isAiThinking}
                  >
                    {isRecording ? <Square className="size-8 text-white fill-white" /> : <Mic className="size-8 text-white" />}
                  </Button>
                  <div className={`text-sm font-medium transition-colors ${isRecording ? 'text-rose-600' : 'text-slate-500'}`}>
                    {isRecording ? "Listening... Release to Send" : "Hold to Speak"}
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
        <div className="flex-1 bg-slate-50 flex flex-col min-w-0">
          <div className="py-4 px-6 border-b border-slate-200 bg-white shrink-0">
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <BarChart3 className="size-5 text-indigo-600" />
              Session Analysis
            </CardTitle>
          </div>
          
          <div className="flex-1 p-6 overflow-y-auto">
            {!analysis ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-20">
                <div className="bg-indigo-50 p-6 rounded-full">
                  <Trophy className="size-12 text-indigo-300" />
                </div>
                <div className="space-y-2 max-w-[250px]">
                  <p className="text-base font-semibold text-slate-900">Get Coach Feedback</p>
                  <p className="text-sm text-slate-500">Complete the scenario and request analysis to see your score and coaching tips.</p>
                </div>
                {messages.length > 0 && wsStatus === 'connected' && (
                  <Button onClick={getAnalysis} disabled={isAiThinking} size="lg" className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-8 shadow-md shadow-indigo-600/20">
                    <Sparkles className="mr-2 size-4" />
                    Analyze Session
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex flex-col items-center p-8 bg-indigo-600 rounded-2xl text-white shadow-lg shadow-indigo-600/20">
                  <div className="text-6xl font-display font-bold">{analysis.score}</div>
                  <div className="text-sm font-medium text-indigo-100 mt-2 tracking-wide uppercase">Overall Score</div>
                </div>
                
                <div className="grid gap-6">
                  <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                    <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <div className="bg-green-100 text-green-700 p-1 rounded-md">
                        <Trophy className="size-4" />
                      </div>
                      Strengths
                    </h4>
                    <ul className="space-y-2">
                      {analysis.strengths.map((s, i) => (
                        <li key={i} className="text-sm text-slate-700 flex items-start gap-2.5">
                          <span className="text-green-500 mt-0.5 text-lg leading-none">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                    <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <div className="bg-red-100 text-red-700 p-1 rounded-md">
                        <AlertCircle className="size-4" />
                      </div>
                      Areas to Improve
                    </h4>
                    <ul className="space-y-2">
                      {analysis.weaknesses.map((w, i) => (
                        <li key={i} className="text-sm text-slate-700 flex items-start gap-2.5">
                          <span className="text-red-500 mt-0.5 text-lg leading-none">•</span> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                
                <div className="bg-brand-50 p-5 rounded-xl border border-brand-100">
                  <p className="text-sm text-brand-900 leading-relaxed">
                    <span className="font-semibold block mb-2 text-brand-700 uppercase tracking-wider text-xs">Coach's Feedback</span>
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
