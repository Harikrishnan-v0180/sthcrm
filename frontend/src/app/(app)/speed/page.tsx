'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3, TrendingUp, Clock, Sparkles, RefreshCw, Zap,
  Building2, Users, ChevronRight,
} from 'lucide-react';
import AIAskBox from '@/components/speed/AIAskBox';
import DashboardRenderer from '@/components/speed/DashboardRenderer';

const SPEED_URL =
  process.env.NEXT_PUBLIC_SPEED_AI_WS_URL
    ?.replace('wss://', 'https://')
    .replace('ws://', 'http://')
    .replace('/ws', '') ??
  'http://localhost:8001';

const QUICK_QUERIES = [
  {
    icon: Sparkles, label: 'Morning brief',
    query: 'Give me a complete executive morning brief — bookings, collections, leads, overdue tasks, and what I need to do today',
  },
  {
    icon: TrendingUp, label: 'Collections & dues',
    query: 'Show me collections dashboard — what has been received, what is outstanding, who are the defaulters, and month-end projection',
  },
  {
    icon: BarChart3, label: 'Lead pipeline',
    query: 'Full pipeline funnel — lead stages, conversion rates, hot leads, source breakdown, and where leads are getting stuck',
  },
  {
    icon: Building2, label: 'Construction status',
    query: 'Construction progress dashboard — Tower A and Tower B milestone completion, delays, contractor status, and possession risk',
  },
  {
    icon: Users, label: 'Sales leaderboard',
    query: 'Sales team performance — leaderboard rankings, bookings this month, targets vs achieved, and who needs coaching',
  },
  {
    icon: Clock, label: 'Bookings & revenue',
    query: 'Bookings intelligence — this month bookings, revenue, project-wise split, CP vs direct, and payment plan breakdown',
  },
  {
    icon: BarChart3, label: 'Marketing ROI',
    query: 'Marketing campaign analytics — CPL by platform, campaign ROI, Facebook vs Google vs 99acres performance, and budget efficiency',
  },
  {
    icon: Building2, label: 'Project comparison',
    query: 'Compare STH Heights vs STH Green Valley — bookings, inventory, collection rate, construction progress, and which project to push',
  },
];

const STATUS_PHRASES = [
  'Speed is thinking…',
  'Pulling your live CRM data…',
  'Crafting the dashboard…',
  'Generating charts and insights…',
  'Almost there…',
];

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
            setError('Request timed out after 90 seconds. Please try a simpler query or check that the Speed AI server is running.');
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
    <div className="flex h-full flex-col bg-[#F6F6F8]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between px-6 pt-6 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#5B5CEB] shadow-sm shadow-[#5B5CEB]/20">
            <Zap size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#1d1d1f]">Speed</h1>
            <p className="mt-0.5 text-xs text-[#86868b]">AI Dashboard Generator</p>
          </div>
        </div>

        {(dashboardData || textResponse || isLoading) && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-[14px] bg-white px-3.5 py-2 text-xs font-medium text-[#86868b] transition-all hover:bg-[#F6F6F8] hover:text-[#1d1d1f]"
            style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 1px 4px rgba(0,0,0,0.02)' }}
          >
            <RefreshCw size={13} />
            New query
          </button>
        )}
      </div>

      {/* Main content */}
      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {showEmpty && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full flex-col items-center justify-center px-6 pb-12"
            >
              <div className="w-full max-w-2xl text-center">
                {/* AI Assistant Card */}
                <div
                  className="mx-auto mb-8 max-w-lg rounded-[32px] bg-white p-8 text-center"
                  style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}
                >
                  <div className="relative mx-auto mb-6 flex h-16 w-16 items-center justify-center">
                    <div className="absolute inset-0 animate-ping rounded-full bg-[#5B5CEB]/10" />
                    <div className="absolute inset-2 animate-ping rounded-full bg-[#5B5CEB]/5" style={{ animationDelay: '0.3s' }} />
                    <div className="relative flex h-16 w-16 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#5B5CEB] to-[#FF8557] shadow-lg shadow-[#5B5CEB]/20">
                      <Zap size={28} className="animate-pulse text-white" />
                    </div>
                  </div>
                  <h2 className="mb-2 text-2xl font-bold tracking-tight text-[#1d1d1f]">
                    What do you want to see?
                  </h2>
                  <p className="mx-auto mb-6 max-w-md text-sm text-[#86868b]">
                    Ask Speed anything about your pipeline, team, tasks, or business.
                    It generates a full enterprise dashboard — live from your CRM.
                  </p>

                  <div className="mb-6 space-y-2 text-left">
                    {[
                      { label: '"Hey Speed, show me today\'s sales pipeline"', },
                      { label: '"Which project is slowing revenue?"', },
                      { label: '"Generate investor report"', },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-[14px] bg-[#F6F6F8] px-4 py-2.5 text-sm text-[#86868b]">
                        <ChevronRight size={14} className="shrink-0 text-[#5B5CEB]" />
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mx-auto max-w-md">
                    <AIAskBox
                      onAsk={handleQuery}
                      isProcessing={isLoading}
                      placeholder="Ask Speed anything…"
                    />
                  </div>
                  <p className="mt-3 text-xs text-[#a1a1a6]">
                    Or say <span className="font-medium text-[#5B5CEB]">"Hey Speed"</span> to trigger with voice
                  </p>
                </div>

                {/* Quick queries */}
                <div className="flex flex-wrap justify-center gap-2">
                  {QUICK_QUERIES.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => handleQuery(item.query)}
                      className="flex items-center gap-2 rounded-[14px] bg-white px-3.5 py-2 text-xs font-medium text-[#86868b] transition-all hover:text-[#1d1d1f]"
                      style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 1px 4px rgba(0,0,0,0.02)' }}
                    >
                      <item.icon size={13} className="text-[#5B5CEB]" />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {showLoader && (
            <motion.div
              key="loader"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="flex h-full items-center justify-center"
            >
              <div className="text-center">
                <div className="relative mx-auto mb-6 flex h-14 w-14 items-center justify-center">
                  <div className="absolute inset-0 animate-ping rounded-full bg-[#5B5CEB]/10" />
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-[16px] bg-[#5B5CEB] shadow-sm shadow-[#5B5CEB]/20">
                    <Zap size={22} className="animate-pulse text-white" />
                  </div>
                </div>
                <p className="text-sm font-medium text-[#1d1d1f]">{phase}</p>
                <p className="mt-1 text-xs text-[#86868b]">Generating your dashboard from live CRM data</p>
                <div className="mx-auto mt-5 h-1 w-48 overflow-hidden rounded-full bg-[rgba(0,0,0,0.06)]">
                  <div className="h-full w-1/2 animate-[loader_1.2s_ease-in-out_infinite] rounded-full bg-[#5B5CEB]" />
                </div>
              </div>
            </motion.div>
          )}

          {error && !isLoading && !dashboardData && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex h-full flex-col items-center justify-center px-6"
            >
              <div className="max-w-md rounded-[32px] bg-white p-8 text-center"
                style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
                  <Sparkles size={20} className="text-red-400" />
                </div>
                <h3 className="mb-2 text-base font-semibold text-[#1d1d1f]">
                  Dashboard generation failed
                </h3>
                <p className="mb-6 text-sm text-[#86868b]">{error}</p>
                <button
                  onClick={handleReset}
                  className="rounded-[14px] bg-[#5B5CEB] px-5 py-2 text-sm font-medium text-white transition-all hover:bg-[#4a4ad6]"
                >
                  Try again
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {showText && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="absolute inset-0 flex flex-col overflow-y-auto"
          >
            <div className="flex-1 px-6 py-6">
              {currentQuery && (
                <p className="mb-4 text-xs text-[#86868b]">
                  <span className="font-medium text-[#1d1d1f]">Query:</span> {currentQuery}
                </p>
              )}
              <div
                className="rounded-[32px] bg-white p-7"
                style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}
              >
                <div className="prose max-w-none text-sm leading-relaxed text-[#1d1d1f]">
                  {textResponse?.split('\n').map((line, i) => (
                    <p key={i} className={line.startsWith('#') ? 'text-base font-semibold text-[#1d1d1f]' : ''}>
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </div>
            <div className="shrink-0 bg-[#F6F6F8] px-6 py-3">
              <AIAskBox
                onAsk={handleQuery}
                isProcessing={isLoading}
                placeholder="Ask a follow-up question…"
              />
            </div>
          </motion.div>
        )}

        {showDashboard && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="absolute inset-0 flex flex-col overflow-y-auto"
          >
            <div className="flex-1 px-6 py-6">
              {currentQuery && (
                <p className="mb-4 text-xs text-[#86868b]">
                  <span className="font-medium text-[#1d1d1f]">Query:</span> {currentQuery}
                </p>
              )}
              <DashboardRenderer data={dashboardData!} />
            </div>
            <div className="shrink-0 bg-[#F6F6F8] px-6 py-3">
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
        @keyframes loader {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}</style>
    </div>
  );
}
