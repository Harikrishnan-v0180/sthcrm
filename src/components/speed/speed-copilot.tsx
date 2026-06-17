'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store/auth-store';

// ── Types ──────────────────────────────────────────────────────────────────

type SpeedStatus = 'offline' | 'asleep' | 'listening' | 'thinking' | 'speaking';

interface ServerMessage {
  type: 'status' | 'transcript' | 'ai_response' | 'audio' | 'show_widget';
  status?: SpeedStatus;
  text?: string;
  data?: string; // base64-encoded MP3 for 'audio' type
  widget?: string;
  // Old server sends navigation inside ai_response
  ui_command?: { action: 'navigate'; target: string };
}

// ── Constants ──────────────────────────────────────────────────────────────

const WS_URL = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL ?? 'ws://127.0.0.1:8000/ws';

const ALLOWED_ROLES = ['SALES_HEAD', 'SUPER_ADMIN'] as const;

// Wake keywords — any of these trigger the listening state
const WAKE_KEYWORDS = [
  'hey speed',
  'ok speed',
  'okay speed',
  'hi speed',
  ' speed', // leading space avoids matching "need" / "seed"
];

// Which CRM page to navigate to when a data tool is invoked
const WIDGET_PAGE: Record<string, string> = {
  get_daily_brief: '/dashboard',
  get_pipeline_funnel: '/pipeline',
  get_pipeline_velocity: '/pipeline',
  get_team_performance: '/leaderboard',
  search_leads: '/leads',
  get_overdue_tasks: '/tasks',
  get_visits_today: '/site-visits',
};

// Visual config per active state
const ORB: Record<
  'listening' | 'thinking' | 'speaking',
  { c: [string, string, string]; glow: string; label: string }
> = {
  listening: {
    c: ['#3b82f6', '#6366f1', '#8b5cf6'],
    glow: '0 0 70px 24px rgba(99,102,241,0.45)',
    label: 'LISTENING',
  },
  thinking: {
    c: ['#f59e0b', '#f97316', '#ef4444'],
    glow: '0 0 70px 24px rgba(245,158,11,0.45)',
    label: 'THINKING',
  },
  speaking: {
    c: ['#10b981', '#06b6d4', '#3b82f6'],
    glow: '0 0 70px 24px rgba(16,185,129,0.45)',
    label: 'SPEAKING',
  },
};

// ── Component ──────────────────────────────────────────────────────────────

export function SpeedCopilot() {
  const { user } = useAuthStore();
  const router = useRouter();

  const allowed = ALLOWED_ROLES.includes((user?.role ?? '') as (typeof ALLOWED_ROLES)[number]);

  const [status, setStatus] = useState<SpeedStatus>('asleep');
  const [transcript, setTranscript] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const retryDelay = useRef(1_000);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Strong ref prevents Chrome from GC-ing the utterance before onend fires
  const uttRef = useRef<SpeechSynthesisUtterance | null>(null);

  // ── Browser TTS — fallback when server sends text (old server protocol) ──

  const speakText = useCallback((text: string, onDone?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone?.();
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    uttRef.current = utt;
    utt.rate = 1.05;
    utt.pitch = 1.0;
    const done = () => {
      uttRef.current = null;
      setStatus('asleep');
      onDone?.();
    };
    utt.onend = done;
    utt.onerror = done;
    // Chrome/macOS: resume() unsticks paused synthesizer; 100ms delay avoids cancel→speak race
    window.speechSynthesis.resume();
    setTimeout(() => window.speechSynthesis.speak(utt), 100);
  }, []);

  // ── Speech Recognition — continuous wake + command in one session ─────

  const initSpeech = useCallback(() => {
    if (typeof window === 'undefined') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    // Kill any existing session first — prevents two instances running simultaneously
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition: any = new SR();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-IN';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const last = event.results.length - 1;
      const text: string = event.results[last][0].transcript.trim().toLowerCase();

      setStatus((cur) => {
        // Block new input while processing or speaking — prevents duplicate commands
        if (cur === 'thinking' || cur === 'speaking') return cur;

        if (cur === 'offline' || cur === 'asleep') {
          const padded = ' ' + text;
          if (WAKE_KEYWORDS.some((kw) => padded.includes(kw))) {
            return 'listening';
          }
        } else if (cur === 'listening') {
          let command = text;
          for (const kw of ['hey speed', 'ok speed', 'okay speed', 'hi speed']) {
            command = command.replace(kw, '').trim();
          }
          if (!command) return cur;
          setTranscript(command);
          wsRef.current?.send(JSON.stringify({ type: 'voice_command', text: command }));
          return 'thinking';
        }
        return cur;
      });
    };

    recognition.onend = () => {
      // Only restart if this is still the active session
      setTimeout(() => {
        if (recognitionRef.current === recognition) {
          try {
            recognition.start();
          } catch {
            /* ignore */
          }
        }
      }, 800);
    };

    try {
      recognition.start();
      // eslint-disable-next-line no-empty
    } catch {}
    recognitionRef.current = recognition;
  }, []);

  // ── WebSocket ─────────────────────────────────────────────────────────

  const connect = useCallback(() => {
    if (!allowed) return;
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) return;
    // Prevent double connection (React StrictMode mounts effects twice in dev)
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      retryDelay.current = 1_000;
      ws.send(JSON.stringify({ type: 'auth', token }));
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'status' && msg.status) {
        // Browser controls the 'asleep' transition (via audio end), ignore server's
        if (msg.status !== 'asleep') setStatus(msg.status);
      } else if (msg.type === 'show_widget' && msg.widget) {
        // Navigate to the relevant CRM page — that IS the canvas
        const page = WIDGET_PAGE[msg.widget];
        if (page) setTimeout(() => router.push(page), 300);
      } else if (msg.type === 'audio' && msg.data) {
        // New server (edge-tts): play base64 MP3
        setStatus('speaking');
        const audio = new Audio(`data:audio/mpeg;base64,${msg.data}`);
        audioRef.current = audio;
        const done = () => {
          audioRef.current = null;
          setStatus('asleep');
        };
        audio.onended = done;
        audio.onerror = done;
        audio.play().catch(done);
      } else if (msg.type === 'ai_response' && msg.text) {
        // Old server: speak text via browser TTS, then navigate if needed
        setStatus('speaking');
        const nav = msg.ui_command;
        speakText(msg.text, () => {
          if (nav?.action === 'navigate' && nav.target) {
            router.push(nav.target);
          }
        });
      }
    };

    ws.onerror = () => setStatus('offline');

    ws.onclose = () => {
      setStatus('offline');
      wsRef.current = null;
      retryTimer.current = setTimeout(() => {
        retryDelay.current = Math.min(retryDelay.current * 2, 30_000);
        connect();
      }, retryDelay.current);
    };
  }, [allowed, router, speakText]);

  useEffect(() => {
    connect();
    initSpeech();
    return () => {
      retryTimer.current && clearTimeout(retryTimer.current);
      wsRef.current?.close();
      recognitionRef.current?.abort();
      audioRef.current?.pause();
      if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    };
  }, [connect, initSpeech]);

  // Clear transcript when going back to sleep
  useEffect(() => {
    if (status === 'asleep') setTranscript('');
  }, [status]);

  // Re-send JWT on token refresh
  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const token = localStorage.getItem('accessToken');
      if (token) wsRef.current.send(JSON.stringify({ type: 'auth', token }));
    }
  }, [user]);

  if (!allowed) return null;

  const isActive = status === 'listening' || status === 'thinking' || status === 'speaking';
  const cfg = isActive ? ORB[status as keyof typeof ORB] : null;

  return (
    <AnimatePresence>
      {isActive && cfg && (
        <motion.div
          key="speed-active"
          initial={{ opacity: 0, y: 60, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 60, scale: 0.85 }}
          transition={{ type: 'spring', damping: 22, stiffness: 280 }}
          className="fixed bottom-8 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-5"
        >
          {/* Transcript chip — shows what Speed heard while thinking */}
          <AnimatePresence mode="wait">
            {transcript && status === 'thinking' && (
              <motion.div
                key="transcript"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
                className="max-w-xs rounded-full border border-white/10 bg-black/60 px-4 py-1.5 text-center shadow-xl backdrop-blur-xl"
              >
                <p className="text-xs text-white/40">{transcript}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Siri orb */}
          <div className="relative flex items-center justify-center">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute rounded-full"
                style={{
                  width: 88 + i * 44,
                  height: 88 + i * 44,
                  background: `radial-gradient(circle, ${cfg.c[0]}18, transparent 70%)`,
                  border: `1px solid ${cfg.c[0]}28`,
                }}
                animate={{ scale: [1, 1.12, 1], opacity: [0.7, 0.15, 0.7] }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  delay: i * 0.35,
                  ease: 'easeInOut',
                }}
              />
            ))}

            <motion.div
              className="relative z-10 h-[88px] w-[88px] rounded-full"
              style={{
                background: `conic-gradient(from 0deg, ${cfg.c[0]}, ${cfg.c[1]}, ${cfg.c[2]}, ${cfg.c[0]})`,
                boxShadow: cfg.glow,
              }}
              animate={
                status === 'thinking'
                  ? { rotate: 360 }
                  : status === 'listening'
                    ? { scale: [1, 1.06, 1] }
                    : { scale: [1, 1.04, 1] }
              }
              transition={
                status === 'thinking'
                  ? { duration: 2.5, repeat: Infinity, ease: 'linear' }
                  : { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <div className="absolute inset-[6px] rounded-full bg-black/25 backdrop-blur-sm" />
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/25 via-transparent to-transparent" />
            </motion.div>
          </div>

          <motion.span
            className="text-[10px] font-semibold tracking-[0.25em] text-white/40 uppercase"
            animate={{ opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            {cfg.label}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
