'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  Clock,
  Sparkles,
  RefreshCw,
  Zap,
  Building2,
  Users,
} from 'lucide-react';
import AIAskBox from '@/components/speed/AIAskBox';
import DashboardRenderer from '@/components/speed/DashboardRenderer';

const SPEED_URL =
  process.env.NEXT_PUBLIC_SPEED_AI_WS_URL?.replace('ws://', 'http://').replace('/ws', '') ??
  'http://localhost:8000';

const QUICK_QUERIES = [
  {
    icon: Sparkles,
    label: 'Morning brief',
    query:
      'Give me a complete executive morning brief — bookings, collections, leads, overdue tasks, and what I need to do today',
  },
  {
    icon: TrendingUp,
    label: 'Collections & dues',
    query:
      'Show me collections dashboard — what has been received, what is outstanding, who are the defaulters, and month-end projection',
  },
  {
    icon: BarChart3,
    label: 'Lead pipeline',
    query:
      'Full pipeline funnel — lead stages, conversion rates, hot leads, source breakdown, and where leads are getting stuck',
  },
  {
    icon: Building2,
    label: 'Construction status',
    query:
      'Construction progress dashboard — Tower A and Tower B milestone completion, delays, contractor status, and possession risk',
  },
  {
    icon: Users,
    label: 'Sales leaderboard',
    query:
      'Sales team performance — leaderboard rankings, bookings this month, targets vs achieved, and who needs coaching',
  },
  {
    icon: Clock,
    label: 'Bookings & revenue',
    query:
      'Bookings intelligence — this month bookings, revenue, project-wise split, CP vs direct, and payment plan breakdown',
  },
  {
    icon: BarChart3,
    label: 'Marketing ROI',
    query:
      'Marketing campaign analytics — CPL by platform, campaign ROI, Facebook vs Google vs 99acres performance, and budget efficiency',
  },
  {
    icon: Building2,
    label: 'Project comparison',
    query:
      'Compare STH Heights vs STH Green Valley — bookings, inventory, collection rate, construction progress, and which project to push',
  },
];

const STATUS_PHRASES = [
  'Speed is thinking…',
  'Pulling your live CRM data…',
  'Crafting the dashboard…',
  'Generating charts and insights…',
  'Almost there…',
];

function SpeedLoader({ phase }: { phase: string }) {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center">
      <div className="relative mb-8">
        <div className="absolute inset-0 animate-ping rounded-full bg-indigo-500/20" />
        <div
          className="absolute inset-2 animate-ping rounded-full bg-indigo-500/10"
          style={{ animationDelay: '0.3s' }}
        />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 shadow-xl shadow-indigo-500/40">
          <Zap size={28} className="animate-pulse text-white" />
        </div>
      </div>
      <h2 className="mb-2 text-lg font-semibold text-white">{phase}</h2>
      <p className="text-sm text-white/40">Building your premium dashboard</p>
      <div className="mt-6 h-1 w-64 overflow-hidden rounded-full bg-white/10">
        <div className="h-full animate-[dash_2s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DashboardData = { plan: any; data: any } | null;

export default function SpeedPage() {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('accessToken') ?? '') : '';

  const [dashboardData, setDashboardData] = useState<DashboardData>(null);
  const [textResponse, setTextResponse] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [phase, setPhase] = useState(STATUS_PHRASES[0]);
  const [error, setError] = useState<string | null>(null);
  const [currentQuery, setCurrentQuery] = useState('');

  const phaseRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const startPhases = useCallback(() => {
    let idx = 0;
    setPhase(STATUS_PHRASES[0]);
    phaseRef.current = setInterval(() => {
      idx = (idx + 1) % STATUS_PHRASES.length;
      setPhase(STATUS_PHRASES[idx]);
    }, 2800);
  }, []);

  const stopPhases = useCallback(() => {
    if (phaseRef.current) {
      clearInterval(phaseRef.current);
      phaseRef.current = null;
    }
  }, []);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setDashboardData(null);
    setTextResponse(null);
    setIsLoading(false);
    setIsDone(false);
    setError(null);
    setCurrentQuery('');
  }, []);

  const handleQuery = useCallback(
    async (query: string) => {
      if (!query.trim() || isLoading) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setCurrentQuery(query);
      setDashboardData(null);
      setTextResponse(null);
      setIsLoading(true);
      setIsDone(false);
      setError(null);
      startPhases();

      let timedOut = false;
      try {
        const timeoutId = setTimeout(() => {
          timedOut = true;
          ctrl.abort();
        }, 90000);
        const res = await fetch(`${SPEED_URL}/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ query }),
          signal: ctrl.signal,
        });
        clearTimeout(timeoutId);

        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const json = await res.json();

        if (json.error) throw new Error(json.error);

        if (json.type === 'dashboard') {
          setDashboardData({ plan: json.plan, data: json.data ?? {} });
        } else {
          setTextResponse(json.content ?? 'No response');
        }
        setIsDone(true);
      } catch (e: unknown) {
        if (e instanceof Error && e.name === 'AbortError') {
          if (timedOut) {
            setError(
              'Request timed out after 90 seconds. Please try a simpler query or check that the Speed AI server is running.',
            );
          }
          return;
        }
        setError(e instanceof Error ? e.message : 'Something went wrong');
      } finally {
        stopPhases();
        setIsLoading(false);
        window.dispatchEvent(new Event('speed:query-done'));
      }
    },
    [isLoading, token, startPhases, stopPhases],
  );

  // Voice commands from SpeedCopilot orb
  useEffect(() => {
    const handler = (e: Event) => {
      const q = (e as CustomEvent<{ query: string }>).detail?.query;
      if (q) handleQuery(q);
    };
    window.addEventListener('speed:voice-query', handler);
    return () => window.removeEventListener('speed:voice-query', handler);
  }, [handleQuery]);

  const showEmpty = !dashboardData && !textResponse && !isLoading && !error;
  const showLoader = isLoading;
  const showDashboard = !!dashboardData && !isLoading;
  const showText = !!textResponse && !isLoading && !dashboardData;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-700 shadow-lg shadow-indigo-500/30">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm leading-none font-bold text-white">Speed</h1>
            <p className="mt-0.5 text-[10px] text-white/40">AI Dashboard Generator</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(dashboardData || textResponse || isLoading) && (
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-white/60 transition-all hover:bg-white/[0.08] hover:text-white"
            >
              <RefreshCw size={11} />
              New query
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLoading
                  ? 'animate-pulse bg-indigo-400'
                  : isDone
                    ? 'bg-emerald-400'
                    : 'bg-white/30'
              }`}
            />
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">
              {isLoading ? 'Generating' : isDone ? 'Live' : 'Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {/* Empty state */}
          {showEmpty && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full flex-col items-center justify-center px-6 py-12"
            >
              <div className="w-full max-w-2xl text-center">
                <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 shadow-2xl shadow-indigo-500/40">
                  <Zap size={36} className="text-white" />
                </div>
                <h2 className="mb-2 text-3xl font-bold text-white">What do you want to see?</h2>
                <p className="mx-auto mb-8 max-w-md text-sm text-white/50">
                  Ask Speed anything about your pipeline, team, tasks, or business. It generates a
                  full enterprise dashboard — live from your CRM. Click any card or chart to
                  navigate.
                </p>

                <div className="mb-8 flex flex-wrap justify-center gap-2">
                  {QUICK_QUERIES.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => handleQuery(item.query)}
                      className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/70 transition-all hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-white"
                    >
                      <item.icon size={11} className="text-indigo-400" />
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="mx-auto max-w-lg">
                  <AIAskBox
                    onAsk={handleQuery}
                    isProcessing={isLoading}
                    placeholder="Ask Speed anything… (voice: say 'Hey Speed')"
                  />
                </div>

                <p className="mt-4 text-[11px] text-white/25">
                  Or say <span className="font-medium text-white/40">&ldquo;Hey Speed&rdquo;</span>{' '}
                  to trigger with voice
                </p>
              </div>
            </motion.div>
          )}

          {/* Loading state */}
          {showLoader && (
            <motion.div
              key="loader"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="h-full"
            >
              <SpeedLoader phase={phase} />
            </motion.div>
          )}

          {/* Error state */}
          {error && !isLoading && !dashboardData && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex h-full flex-col items-center justify-center px-6"
            >
              <div className="max-w-md rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center">
                <div className="mb-4 text-4xl">⚡</div>
                <h3 className="mb-2 text-base font-semibold text-white">
                  Dashboard generation failed
                </h3>
                <p className="mb-6 text-sm text-white/50">{error}</p>
                <button
                  onClick={handleReset}
                  className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40"
                >
                  Try again
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Text response */}
        {showText && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="absolute inset-0 flex flex-col overflow-y-auto"
          >
            <div className="flex-1 px-6 py-6">
              {currentQuery && (
                <p className="mb-5 text-xs text-white/30">
                  <span className="font-medium text-white/50">Query:</span> {currentQuery}
                </p>
              )}
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-8">
                <div className="prose prose-invert max-w-none text-sm leading-relaxed text-white/80">
                  {textResponse?.split('\n').map((line, i) => (
                    <p key={i} className={line.startsWith('#') ? 'text-base font-semibold text-white' : ''}>
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </div>
            <div className="shrink-0 border-t border-white/[0.06] bg-[#07080f] px-6 py-3">
              <AIAskBox
                onAsk={handleQuery}
                isProcessing={isLoading}
                placeholder="Ask a follow-up question…"
              />
            </div>
          </motion.div>
        )}

        {/* Dashboard — rendered by React, fully clickable, no iframe */}
        {showDashboard && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="absolute inset-0 flex flex-col overflow-y-auto"
          >
            <div className="flex-1 px-6 py-6">
              {currentQuery && (
                <p className="mb-5 text-xs text-white/30">
                  <span className="font-medium text-white/50">Query:</span> {currentQuery}
                </p>
              )}
              <DashboardRenderer data={dashboardData!} />
            </div>

            {/* Follow-up ask bar */}
            <div className="shrink-0 border-t border-white/[0.06] bg-[#07080f] px-6 py-3">
              <AIAskBox
                onAsk={handleQuery}
                isProcessing={isLoading}
                placeholder="Ask a follow-up question…"
              />
            </div>
          </motion.div>
        )}
      </div>

      <style>{`
        @keyframes dash {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(400%); }
        }
      `}</style>
    </div>
  );
}
