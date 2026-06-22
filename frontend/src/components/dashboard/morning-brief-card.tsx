'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { dashboardApi, mentorApi } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MarkdownText } from '@/components/shared/markdown-text';
import {
  MapPin,
  ClipboardCheck,
  Flame,
  AlertTriangle,
  Bot,
  ArrowUp,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import type {
  MentorMessage,
  MorningBriefResponse,
  MorningBriefVisitSummary,
  MorningBriefHotLeadSummary,
  MorningBriefTaskSummary,
  ProblemDetail,
} from '@/lib/api/types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type BriefMessageType =
  | 'text'
  | 'stats-card'
  | 'visits-list'
  | 'hot-leads-list'
  | 'tasks-list'
  | 'actions'
  | 'user'
  | 'mentor';

interface BriefChatMessage {
  id: string;
  type: BriefMessageType;
  text: string;
  data?: {
    stats?: { visitsToday: number; tasksDue: number; hotLeads: number; overdueFollowups: number };
    visits?: MorningBriefVisitSummary[];
    hotLeads?: MorningBriefHotLeadSummary[];
    tasks?: MorningBriefTaskSummary[];
    actions?: string[];
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBriefDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

function formatVisitTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

function plural(n: number, word: string): string {
  return n === 1 ? `${n} ${word}` : `${n} ${word}s`;
}

function buildMessages(brief: MorningBriefResponse, firstName: string): BriefChatMessage[] {
  const msgs: BriefChatMessage[] = [];
  const date = formatBriefDate(brief.briefDate);

  msgs.push({
    id: 'greeting',
    type: 'text',
    text: `Good morning, ${firstName}! Here's your brief for ${date}.`,
  });

  msgs.push({
    id: 'stats',
    type: 'stats-card',
    text: "Here's where things stand today:",
    data: {
      stats: {
        visitsToday: brief.visitsToday,
        tasksDue: brief.tasksDue,
        hotLeads: brief.hotLeads,
        overdueFollowups: brief.overdueFollowups,
      },
    },
  });

  if (brief.visits.length > 0) {
    msgs.push({
      id: 'visits',
      type: 'visits-list',
      text: `You have ${plural(brief.visitsToday, 'site visit')} lined up today:`,
      data: { visits: brief.visits.slice(0, 5) },
    });
  }

  if (brief.hotLeadsList.length > 0) {
    msgs.push({
      id: 'hot-leads',
      type: 'hot-leads-list',
      text: `${plural(brief.hotLeads, 'lead')} running hot right now:`,
      data: { hotLeads: brief.hotLeadsList.slice(0, 5) },
    });
  }

  if (brief.tasks.length > 0) {
    msgs.push({
      id: 'tasks',
      type: 'tasks-list',
      text: `You've got ${plural(brief.tasksDue, 'task')} due today:`,
      data: { tasks: brief.tasks.slice(0, 5) },
    });
  }

  if (brief.suggestedActions.length > 0) {
    msgs.push({
      id: 'actions',
      type: 'actions',
      text: "Here's what I'd suggest:",
      data: { actions: brief.suggestedActions },
    });
  }

  msgs.push({
    id: 'signoff',
    type: 'text',
    text: 'Ask me anything — leads, pipeline, tasks, performance. I have access to live CRM data.',
  });

  return msgs;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3">
      <BotAvatar />
      <div className="rounded-xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-1.5" role="status" aria-label="Assistant is typing">
          <span className="size-1.5 animate-pulse rounded-full bg-slate-400" />
          <span className="size-1.5 animate-pulse rounded-full bg-slate-400 [animation-delay:150ms]" />
          <span className="size-1.5 animate-pulse rounded-full bg-slate-400 [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}

function BotAvatar() {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
      <Bot className="size-4" />
    </div>
  );
}

function StatChipGrid({ stats }: { stats: NonNullable<BriefChatMessage['data']>['stats'] }) {
  if (!stats) return null;
  const items = [
    { icon: <MapPin className="size-4 text-blue-500" />, label: 'Visits Today', value: stats.visitsToday },
    { icon: <ClipboardCheck className="size-4 text-rose-600" />, label: 'Tasks Due', value: stats.tasksDue },
    { icon: <Flame className="size-4 text-red-500" />, label: 'Hot Leads', value: stats.hotLeads },
    { icon: <AlertTriangle className="size-4 text-orange-500" />, label: 'Overdue', value: stats.overdueFollowups, highlight: stats.overdueFollowups > 0 },
  ];

  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      {items.map((item) => (
        <div
          key={item.label}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
            item.highlight ? 'border-red-200 bg-red-50' : 'border-slate-100 bg-slate-50'
          }`}
        >
          {item.icon}
          <div>
            <p className="text-base font-semibold leading-none tabular-nums">{item.value}</p>
            <p className="text-[11px] text-slate-500">{item.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function VisitListContent({ visits }: { visits: MorningBriefVisitSummary[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      {visits.map((v) => (
        <div key={v.visitId} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-800">{v.leadName}</span>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px]">{v.projectName}</Badge>
            <span className="text-xs text-slate-400">{formatVisitTime(v.scheduledAt)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HotLeadListContent({ leads }: { leads: MorningBriefHotLeadSummary[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      {leads.map((l) => (
        <div key={l.leadId} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <Link href={`/leads/${l.leadId}`} className="font-medium text-blue-600 hover:underline">
            {l.leadName}
          </Link>
          <Badge variant="secondary" className="text-[10px] tabular-nums">Score: {l.score}</Badge>
        </div>
      ))}
    </div>
  );
}

function TaskListContent({ tasks }: { tasks: MorningBriefTaskSummary[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      {tasks.map((t) => (
        <div key={t.taskId} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">
          {t.title}
        </div>
      ))}
    </div>
  );
}

function ActionListContent({ actions }: { actions: string[] }) {
  return (
    <ul className="mt-2 space-y-1 pl-1">
      {actions.map((a, i) => (
        <li key={i} className="text-sm text-slate-700">
          <span className="mr-2 text-slate-400">{i + 1}.</span>
          {a}
        </li>
      ))}
    </ul>
  );
}

function MessageContent({ message }: { message: BriefChatMessage }) {
  return (
    <>
      <MarkdownText className="text-sm leading-relaxed text-slate-800">
        {message.text}
      </MarkdownText>
      {message.type === 'stats-card' && <StatChipGrid stats={message.data?.stats} />}
      {message.type === 'visits-list' && message.data?.visits && <VisitListContent visits={message.data.visits} />}
      {message.type === 'hot-leads-list' && message.data?.hotLeads && <HotLeadListContent leads={message.data.hotLeads} />}
      {message.type === 'tasks-list' && message.data?.tasks && <TaskListContent tasks={message.data.tasks} />}
      {message.type === 'actions' && message.data?.actions && <ActionListContent actions={message.data.actions} />}
    </>
  );
}

function ChatBubble({ message, index }: { message: BriefChatMessage; index: number }) {
  const isUser = message.type === 'user';
  if (isUser) {
    return (
      <div
        className="animate-in fade-in slide-in-from-bottom-2 flex items-start justify-end gap-3 duration-300"
        style={{ animationDelay: `${index * 30}ms`, animationFillMode: 'backwards' }}
      >
        <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-slate-900 px-4 py-2.5 text-sm text-white">
          {message.text}
        </div>
      </div>
    );
  }
  return (
    <div
      className="animate-in fade-in slide-in-from-bottom-2 flex items-start gap-3 duration-300"
      style={{ animationDelay: `${index * 30}ms`, animationFillMode: 'backwards' }}
    >
      <BotAvatar />
      <div className="max-w-[85%] rounded-xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <MessageContent message={message} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function MorningBriefCard() {
  const user = useAuthStore((s) => s.user);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: brief, isLoading } = useQuery({
    queryKey: ['morning-brief'],
    queryFn: () => dashboardApi.morningBrief().then((res) => res.data),
    refetchInterval: 300000,
  });

  const firstName = user?.fullName?.split(' ')[0] ?? 'there';

  const briefMessages = useMemo(
    () => (brief ? buildMessages(brief, firstName) : []),
    [brief, firstName],
  );

  // Stagger the initial brief reveal so it animates in like a chat.
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setRevealedCount(0);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [briefMessages]);

  useEffect(() => {
    if (briefMessages.length === 0) return;
    if (revealedCount < briefMessages.length) {
      const delay = revealedCount === 0 ? 300 : 600;
      const timer = setTimeout(() => setRevealedCount((c) => c + 1), delay);
      return () => clearTimeout(timer);
    }
  }, [revealedCount, briefMessages.length]);

  // ── Live chat: user → mentor backend → reply ─────────────────────────────
  const [extraMessages, setExtraMessages] = useState<BriefChatMessage[]>([]);
  const [input, setInput] = useState('');

  const ask = useMutation({
    mutationFn: (text: string) => {
      // Send the prior user/mentor turns as conversation history.
      const history: MentorMessage[] = extraMessages
        .filter((m) => m.type === 'user' || m.type === 'mentor')
        .map((m) => ({ role: m.type === 'user' ? 'user' : 'assistant', content: m.text }));
      return mentorApi.chat({ message: text, history });
    },
    onMutate: (text) => {
      setExtraMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, type: 'user', text },
      ]);
      setInput('');
    },
    onSuccess: (resp) => {
      setExtraMessages((prev) => [
        ...prev,
        { id: `m-${Date.now()}`, type: 'mentor', text: resp.data.reply },
      ]);
    },
    onError: (error) => {
      const axiosError = error as AxiosError<ProblemDetail>;
      const msg = axiosError.response?.data?.detail ?? 'Mentor is unavailable right now.';
      toast.error(msg);
      setExtraMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, type: 'mentor', text: `_${msg}_` },
      ]);
    },
  });

  const allMessages = useMemo(
    () => [...briefMessages.slice(0, revealedCount), ...extraMessages],
    [briefMessages, revealedCount, extraMessages],
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [allMessages.length, ask.isPending]);

  function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || ask.isPending) return;
    ask.mutate(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (isLoading) {
    return <ChatSkeleton />;
  }

  if (!brief) return null;

  const dateLabel = formatShortDate(brief.briefDate);
  const briefStillRevealing = revealedCount < briefMessages.length;

  return (
    <div className="flex h-full min-h-[440px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-900 px-4 py-3">
        <span className="size-2 rounded-full bg-emerald-400" />
        <div className="flex-1">
          <p className="text-sm font-medium text-white">P2 Assistant</p>
          <p className="text-[10px] text-slate-400">
            {ask.isPending ? 'Thinking…' : 'Online · Live AI'}
          </p>
        </div>
        <span className="text-xs text-slate-500">{dateLabel}</span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-slate-50 px-4 py-4">
        {allMessages.map((msg, i) => (
          <ChatBubble key={msg.id} message={msg} index={i} />
        ))}
        {(briefStillRevealing || ask.isPending) && <TypingIndicator />}
      </div>

      {/* Input bar — now live */}
      <div className="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask P2 Assistant…"
          disabled={ask.isPending}
          className="flex-1 text-sm"
        />
        <Button
          size="sm"
          onClick={handleSend}
          disabled={!input.trim() || ask.isPending}
          aria-label="Send message"
        >
          {ask.isPending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
        </Button>
      </div>
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="flex h-full min-h-[440px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-900 px-4 py-3">
        <div className="size-2 rounded-full bg-slate-700" />
        <div className="h-3 w-24 rounded bg-slate-700" />
      </div>
      <div className="flex-1 space-y-4 bg-slate-50 px-4 py-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3">
            <div className="size-7 shrink-0 rounded-full skeleton-shimmer" />
            <div
              className="h-16 rounded-xl skeleton-shimmer"
              style={{ width: `${50 + i * 12}%` }}
            />
          </div>
        ))}
      </div>
      <div className="border-t border-slate-200 px-4 py-3">
        <div className="h-9 w-full rounded-lg skeleton-shimmer" />
      </div>
    </div>
  );
}
