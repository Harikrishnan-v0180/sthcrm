'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Menu, MessageSquarePlus, Sparkles, Trash2, Mic } from 'lucide-react';
import { mentorApi } from '@/lib/api/client';
import type { MentorSessionResponse, MentorToolCall } from '@/lib/api/types';
import { MentorChat } from '@/components/mentor/mentor-chat';
import { LiveVoiceMentor } from '@/components/mentor/live-voice-mentor';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ── Role-play scenarios ────────────────────────────────────────────────────

const SCENARIOS = [
  {
    id: 'cold_call',
    label: 'Cold Call',
    emoji: '📞',
    description: 'Practice opening a cold call with a skeptical prospect.',
    systemPrime:
      '[ROLEPLAY SCENARIO] You are Mr. Rajan Mehta, a busy IT professional in Hyderabad. A salesperson cold-called you about a real estate project. You are slightly annoyed at the interruption and skeptical. Push back on price. Ask about possession date and builder track record. Do NOT reveal your budget. Speak naturally as a real person, not as an AI.',
    intro:
      "I'm the skeptical prospect you just cold-called. Go ahead — pitch your project. I'll push back.",
  },
  {
    id: 'price_negotiation',
    label: 'Price Negotiation',
    emoji: '💰',
    description: 'Handle a buyer who wants a 5–10% discount before signing.',
    systemPrime:
      '[ROLEPLAY SCENARIO] You are Mrs. Lakshmi Venkat. You have seen the flat and are interested but want a discount. Push for at least 5% off. Mention that a competitor builder offered a lower rate. Ask for freebies — car park, modular kitchen. Your max budget is ₹8L below the quoted price. Only agree to book when you feel the deal is genuinely good.',
    intro: "I like the flat, but the price needs to come down. Let's negotiate. Make me an offer.",
  },
  {
    id: 'site_visit',
    label: 'Site Visit Pitch',
    emoji: '🏗️',
    description: 'Walk a buyer through the project during a live site visit.',
    systemPrime:
      "[ROLEPLAY SCENARIO] You are Mr. Suresh Babu visiting the site with your wife. You have concerns about construction quality, possession timeline, and maintenance charges. Ask to see the sample flat. Question the ceiling height, water supply, parking, and the builder's past projects. Your wife (silent) is unhappy about the kitchen layout. Demand thorough answers before showing any interest.",
    intro:
      "We've arrived at the site. Show us around. We have a lot of questions before we decide anything.",
  },
  {
    id: 'objection_handling',
    label: 'Objection Handling',
    emoji: '🛡️',
    description: 'Face 5 classic objections one at a time — close only when all are handled.',
    systemPrime:
      "[ROLEPLAY SCENARIO] You are a prospect with 5 objections: (1) 'Price is higher than competitor X', (2) 'I'm not ready to decide today', (3) 'I need to discuss with my family first', (4) 'The location is inconvenient for my office', (5) 'What happens if possession gets delayed?'. Raise them one at a time. Only soften and show real interest after all 5 are addressed convincingly.",
    intro: "I have some concerns before I can commit. Let's talk through them one by one.",
  },
] as const;

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

export default function MentorPage() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [scenarioPrimer, setScenarioPrimer] = useState<string | undefined>();
  const [scenarioIntro, setScenarioIntro] = useState<string | undefined>();
  const [liveVoiceScenario, setLiveVoiceScenario] = useState<(typeof SCENARIOS)[number] | null>(null);

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery({
    queryKey: ['mentor-sessions'],
    queryFn: () => mentorApi.listSessions().then((r) => r.data),
  });

  useEffect(() => {
    if (!activeId && sessions.length > 0) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setActiveId(sessions[0].id);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [sessions, activeId]);

  const createMutation = useMutation({
    mutationFn: (title?: string) => mentorApi.createSession(title).then((r) => r.data),
    onSuccess: (s) => {
      queryClient.invalidateQueries({ queryKey: ['mentor-sessions'] });
      setActiveId(s.id);
    },
    onError: () => toast.error('Could not create a new chat'),
  });

  function startScenario(s: (typeof SCENARIOS)[number]) {
    setScenarioPrimer(s.systemPrime);
    setScenarioIntro(s.intro);
    createMutation.mutate(s.label);
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mentorApi.deleteSession(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['mentor-sessions'] });
      if (activeId === id) setActiveId(null);
    },
    onError: () => toast.error('Could not delete chat'),
  });

  const { data: persistedMessages, isLoading: messagesLoading } = useQuery({
    queryKey: ['mentor-messages', activeId],
    queryFn: () =>
      activeId ? mentorApi.getSessionMessages(activeId).then((r) => r.data) : Promise.resolve([]),
    enabled: !!activeId,
    refetchOnWindowFocus: false,
  });

  const initialMessages = useMemo(
    () =>
      (persistedMessages ?? []).map((m) => {
        let toolCalls: MentorToolCall[] | undefined;
        if (m.toolCallsJson) {
          try {
            toolCalls = JSON.parse(m.toolCallsJson) as MentorToolCall[];
          } catch {
            toolCalls = undefined;
          }
        }
        return { id: m.id, role: m.role, content: m.content, toolCalls };
      }),
    [persistedMessages],
  );

  return (
    <div className="flex h-[calc(100vh-7rem)] gap-3">
      {/* Mobile sessions overlay (sm and below) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 sm:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        className={cn(
          'flex w-64 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white',
          'fixed inset-y-0 left-0 z-50 sm:relative sm:inset-auto sm:z-auto',
          sidebarOpen ? 'flex' : 'hidden sm:flex',
        )}
      >
        <div className="border-b border-slate-200 p-2">
          <Button
            onClick={() => {
              setScenarioPrimer(undefined);
              setScenarioIntro(undefined);
              createMutation.mutate(undefined);
            }}
            disabled={createMutation.isPending}
            className="w-full justify-center"
            size="sm"
          >
            {createMutation.isPending ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <MessageSquarePlus className="mr-1.5 size-4" />
            )}
            New chat
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-1">
          {sessionsLoading ? (
            <div className="flex h-24 items-center justify-center">
              <Loader2 className="size-4 animate-spin text-slate-400" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500">
              No chats yet. Click <span className="font-medium">New chat</span> to start.
            </p>
          ) : (
            sessions.map((s: MentorSessionResponse) => (
              <div
                key={s.id}
                onClick={() => {
                  setActiveId(s.id);
                  setSidebarOpen(false);
                  setScenarioPrimer(undefined);
                  setScenarioIntro(undefined);
                }}
                className={cn(
                  'group flex cursor-pointer items-start justify-between gap-1 rounded-md px-2 py-2 text-xs hover:bg-slate-50',
                  s.id === activeId && 'bg-brand-yellow-50',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-900">{s.title}</div>
                  <div className="text-[10px] text-slate-400">{relTime(s.updatedAt)}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete chat "${s.title}"?`)) deleteMutation.mutate(s.id);
                  }}
                  aria-label="Delete chat"
                  className="hover:text-rose-600 opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chats"
            className="flex size-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 sm:hidden"
          >
            <Menu className="size-4" />
          </button>
          <div className="bg-brand-yellow-100 text-brand-yellow-700 flex size-9 items-center justify-center rounded-lg">
            <Sparkles className="size-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-slate-900 sm:text-2xl">
              P2 Mentor
            </h1>
            <p className="hidden text-xs text-slate-600 sm:block sm:text-sm">
              Your AI assistant across every CRM module — chats are private to you and persist.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {activeId === null ? (
            <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
              <div>
                <Sparkles className="mx-auto mb-2 size-8 text-slate-300" />
                <p className="text-sm text-slate-500">
                  Click <span className="font-medium">New chat</span> or pick a role-play scenario
                  below.
                </p>
              </div>
              {/* Role-play scenario cards */}
              <div className="w-full max-w-xl">
                <p className="mb-3 text-xs font-semibold tracking-widest text-slate-400 uppercase">
                  Sales Training Scenarios
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {SCENARIOS.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-all hover:border-neutral-400 hover:bg-white hover:shadow-sm"
                    >
                      <span className="text-xl">{s.emoji}</span>
                      <span className="text-xs font-semibold text-slate-800">{s.label}</span>
                      <span className="text-[11px] leading-snug text-slate-500">
                        {s.description}
                      </span>
                      <div className="flex gap-2 mt-2 w-full">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="w-full text-xs" 
                          onClick={(e) => { e.stopPropagation(); startScenario(s); }}
                          disabled={createMutation.isPending}
                        >
                          Text Chat
                        </Button>
                        <Button 
                          size="sm" 
                          className="w-full text-xs bg-brand-600 hover:bg-brand-700 text-white" 
                          onClick={(e) => { e.stopPropagation(); setLiveVoiceScenario(s); }}
                        >
                          <Mic className="size-3 mr-1" />
                          Voice
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : messagesLoading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="size-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <MentorChat
              key={activeId}
              variant="page"
              sessionId={activeId}
              scenarioPrimer={scenarioPrimer}
              initialMessages={
                scenarioIntro
                  ? [{ id: 'scenario-intro', role: 'assistant', content: scenarioIntro }]
                  : initialMessages
              }
              onFirstSend={() => queryClient.invalidateQueries({ queryKey: ['mentor-sessions'] })}
            />
          )}
        </div>
      </div>
      
      {liveVoiceScenario && (
        <LiveVoiceMentor
          scenarioPrompt={liveVoiceScenario.systemPrime}
          scenarioTitle={liveVoiceScenario.label}
          onClose={() => setLiveVoiceScenario(null)}
        />
      )}
    </div>
  );
}
