'use client';

import { useMemo, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MessageCircle, Megaphone, Search, Send, Phone } from 'lucide-react';
import { leadsApi, whatsappApi } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';

const BROADCAST_ROLES = new Set([
  'SUPER_ADMIN',
  'SALES_HEAD',
  'SALES_MANAGER',
]);
import type {
  WhatsAppConversationResponse,
  WhatsAppMessageResponse,
} from '@/lib/api/types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageBubble } from '@/components/whatsapp/message-bubble';
import { cn } from '@/lib/utils';

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

export default function WhatsAppInboxPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const canBroadcast = user ? BROADCAST_ROLES.has(user.role) : false;
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Debounce so we don't hit /leads?q= on every keystroke.
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  // Inbox left rail
  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['wa-conversations'],
    queryFn: () => whatsappApi.listConversations().then((r) => r.data),
    // Poll every 20s so inbound replies show up without manual refresh.
    refetchInterval: 20_000,
  });

  // Auto-pick the most recent conversation on first load
  useEffect(() => {
    if (!selectedLeadId && conversations.length > 0) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setSelectedLeadId(conversations[0].leadId);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [conversations, selectedLeadId]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.leadName.toLowerCase().includes(q) ||
        c.leadPhone.toLowerCase().includes(q) ||
        c.leadDisplayId.toLowerCase().includes(q) ||
        (c.lastMessage ?? '').toLowerCase().includes(q)
    );
  }, [conversations, debouncedSearch]);

  // Server-side lead search — used when the user types something and we
  // want to surface leads that don't have an existing WhatsApp thread yet
  // (so they can start a new chat).
  const { data: newChatLeadsPage } = useQuery({
    queryKey: ['wa-search-leads', debouncedSearch],
    queryFn: () =>
      leadsApi
        .list({ q: debouncedSearch, page: 0, size: 6, archived: false })
        .then((r) => r.data),
    enabled: debouncedSearch.length >= 2,
    staleTime: 30_000,
  });

  // Leads from the server search that AREN'T already in our existing
  // conversations list — those are the "start new chat" candidates.
  const existingLeadIds = useMemo(
    () => new Set(conversations.map((c) => c.leadId)),
    [conversations]
  );
  const newChatLeads = useMemo(
    () =>
      (newChatLeadsPage?.content ?? []).filter((l) => !existingLeadIds.has(l.id)).slice(0, 5),
    [newChatLeadsPage, existingLeadIds]
  );

  // For threads opened against a "new chat" lead, we may not have a row in
  // conversations yet — synthesize the selected metadata from leadDetail.
  const selectedFromConvos = useMemo(
    () => conversations.find((c) => c.leadId === selectedLeadId) ?? null,
    [conversations, selectedLeadId]
  );

  // Selected lead's thread
  const { data: messages = [] } = useQuery({
    queryKey: ['wa-thread', selectedLeadId],
    queryFn: () =>
      selectedLeadId
        ? whatsappApi.getByLead(selectedLeadId).then((r) => r.data)
        : Promise.resolve([] as WhatsAppMessageResponse[]),
    enabled: !!selectedLeadId,
    refetchInterval: selectedLeadId ? 10_000 : false,
  });

  // Lead detail for the right rail
  const { data: leadDetail } = useQuery({
    queryKey: ['lead', selectedLeadId],
    queryFn: () =>
      selectedLeadId ? leadsApi.get(selectedLeadId).then((r) => r.data) : Promise.resolve(null),
    enabled: !!selectedLeadId,
  });

  // Scroll to bottom when thread loads or grows
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, selectedLeadId]);

  // Unified "selected" — prefers the conversations row, falls back to leadDetail
  // for new chats (lead exists but no messages yet).
  const selected = useMemo(() => {
    if (selectedFromConvos) return selectedFromConvos;
    if (leadDetail && selectedLeadId) {
      return {
        leadId: leadDetail.id,
        leadName: leadDetail.fullName,
        leadDisplayId: leadDetail.displayId,
        leadPhone: leadDetail.phone,
        leadStage: leadDetail.currentStage,
        lastMessage: null,
        lastMessageDirection: null,
        lastMessageAt: null,
      } as WhatsAppConversationResponse;
    }
    return null;
  }, [selectedFromConvos, leadDetail, selectedLeadId]);

  const [planLimitHit, setPlanLimitHit] = useState(false);

  const sendMutation = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error('No conversation selected');
      return whatsappApi.sendMessage({
        leadId: selected.leadId,
        customerPhone: selected.leadPhone,
        content: draft.trim(),
      });
    },
    onSuccess: () => {
      setDraft('');
      setPlanLimitHit(false);
      queryClient.invalidateQueries({ queryKey: ['wa-thread', selectedLeadId] });
      queryClient.invalidateQueries({ queryKey: ['wa-conversations'] });
    },
    onError: (err: unknown) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? '';
      if (detail.startsWith('PLAN_LIMIT')) {
        setPlanLimitHit(true);
      } else {
        toast.error(
          detail ||
            'Send failed. Free-form messages only work within 24 hours of the customer’s last reply.'
        );
      }
    },
  });

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (draft.trim() && !sendMutation.isPending) sendMutation.mutate();
    }
  }

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col overflow-hidden">
      {/* Page header */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-slate-900 sm:text-2xl">
            WhatsApp
          </h1>
          <p className="hidden text-xs text-slate-600 sm:block sm:text-sm">
            Live conversations with your leads. Free-form replies inside the 24-hour window.
          </p>
        </div>
        {canBroadcast && (
          <Link href="/whatsapp/broadcast" className="shrink-0">
            <Button size="sm" className="sm:size-default">
              <Megaphone className="mr-1.5 size-4" />
              <span className="hidden sm:inline">Bulk message</span>
              <span className="sm:hidden">Bulk</span>
            </Button>
          </Link>
        )}
      </div>

      {/* 3-column on desktop; mobile shows ONE column at a time. */}
      <div
        className={cn(
          'flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white',
          // desktop: 3-col grid
          'lg:grid lg:grid-cols-[280px_1fr_280px] lg:gap-3',
          // mobile: only show the column the user is in
          // - no selection → show LEFT (conversation list)
          // - selection → show MIDDLE (thread), hide LEFT, hide RIGHT
          selectedLeadId ? 'flex flex-col' : 'flex flex-col'
        )}
      >
        {/* LEFT — conversations (mobile: hidden once a thread is open) */}
        <div
          className={cn(
            'flex-col border-r border-slate-200 lg:flex',
            selectedLeadId ? 'hidden lg:flex' : 'flex'
          )}
        >
          <div className="border-b border-slate-200 p-2">
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search name, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 text-sm"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex h-32 items-center justify-center text-xs text-slate-500">
                Loading…
              </div>
            ) : filtered.length === 0 && newChatLeads.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center text-center">
                <MessageCircle className="mb-1 size-6 text-slate-300" />
                <p className="text-xs text-slate-500">
                  {debouncedSearch ? 'No matching leads' : 'No conversations yet'}
                </p>
              </div>
            ) : (
              <>
                {filtered.length > 0 && debouncedSearch && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Conversations
                  </div>
                )}
                {filtered.map((c) => (
                  <button
                    key={c.leadId}
                    type="button"
                    onClick={() => setSelectedLeadId(c.leadId)}
                    className={cn(
                      'flex w-full items-start gap-2 border-b border-slate-100 px-3 py-2.5 text-left transition-colors hover:bg-slate-50',
                      c.leadId === selectedLeadId && 'bg-brand-yellow-50'
                    )}
                  >
                    <div className="bg-brand-yellow-100 text-brand-yellow-700 flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-medium">
                      {c.leadName
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {c.leadName}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {timeAgo(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="truncate text-xs text-slate-500">
                          {c.lastMessageDirection === 'outbound' ? 'You: ' : ''}
                          {c.lastMessage ?? c.leadPhone}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
                {newChatLeads.length > 0 && (
                  <>
                    <div className="border-t border-slate-200 px-3 pt-2 pb-1 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Start new chat
                    </div>
                    {newChatLeads.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedLeadId(l.id)}
                        className={cn(
                          'flex w-full items-start gap-2 border-b border-slate-100 px-3 py-2.5 text-left transition-colors hover:bg-slate-50',
                          l.id === selectedLeadId && 'bg-brand-yellow-50'
                        )}
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-medium text-slate-600">
                          {l.fullName
                            .split(' ')
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-slate-900">
                            {l.fullName}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {l.phone} · {l.displayId}
                          </div>
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* MIDDLE — thread (mobile: only shown when a conversation is selected) */}
        <div
          className={cn(
            'flex-col bg-slate-50 lg:flex',
            selected ? 'flex' : 'hidden lg:flex'
          )}
        >
          {!selected ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <MessageCircle className="mb-2 size-8 text-slate-300" />
              <p className="text-sm text-slate-500">Select a conversation</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
                <button
                  type="button"
                  onClick={() => setSelectedLeadId(null)}
                  aria-label="Back to conversation list"
                  className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 lg:hidden"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-900">
                    {selected.leadName}
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {selected.leadPhone} · {selected.leadDisplayId}
                  </div>
                </div>
              </div>
              <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
                {messages.length === 0 ? (
                  <div className="flex h-32 items-center justify-center text-xs text-slate-500">
                    No messages yet — type below to start.
                  </div>
                ) : (
                  [...messages]
                    .reverse()
                    .map((m: WhatsAppMessageResponse) => <MessageBubble key={m.id} message={m} />)
                )}
              </div>
              <div className="border-t border-slate-200 bg-white p-2">
                {planLimitHit ? (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs">
                    <p className="font-medium text-amber-900">
                      Free-form messaging needs AiSensy Pro
                    </p>
                    <p className="mt-1 text-amber-800">
                      Your AiSensy plan only includes the Campaign API. To reply with custom
                      text, either{' '}
                      <a
                        href="https://app.aisensy.com"
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        open AiSensy
                      </a>{' '}
                      and chat from there{canBroadcast ? (
                        <>
                          , or send an approved template via{' '}
                          <Link href="/whatsapp/broadcast" className="underline">
                            Bulk message
                          </Link>
                        </>
                      ) : (
                        <> (ask your manager to send a template)</>
                      )}.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPlanLimitHit(false)}
                      className="mt-2 text-[11px] text-amber-700 underline"
                    >
                      Dismiss & try again
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-end gap-2">
                      <textarea
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Type a message... (Enter to send)"
                        className="focus:border-indigo-400 focus:ring-indigo-500/20 max-h-32 min-h-9 flex-1 resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:ring-2 focus:outline-none"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => draft.trim() && sendMutation.mutate()}
                        disabled={!draft.trim() || sendMutation.isPending}
                      >
                        <Send className="size-4" />
                      </Button>
                    </div>
                    <p className="mt-1 px-1 text-[10px] text-slate-400">
                      Free-form only inside WhatsApp&apos;s 24-hour window. Use{' '}
                      <Link href="/whatsapp/broadcast" className="underline">
                        Bulk message
                      </Link>{' '}
                      for cold outreach via approved templates.
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* RIGHT — lead profile (desktop only; mobile collapses it for screen space) */}
        <div className="hidden flex-col border-l border-slate-200 p-3 lg:flex">
          {!selected ? (
            <p className="text-xs text-slate-400">Select a conversation</p>
          ) : (
            <div className="space-y-3">
              <div className="text-center">
                <div className="bg-brand-yellow-100 text-brand-yellow-700 mx-auto flex size-14 items-center justify-center rounded-full text-lg font-semibold">
                  {selected.leadName
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-900">
                  {selected.leadName}
                </div>
                <Link
                  href={`/leads/${selected.leadId}`}
                  className="text-rose-600 text-xs underline"
                >
                  Open lead details
                </Link>
              </div>

              <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="size-3.5" />
                  {selected.leadPhone}
                </div>
                <div className="text-slate-500">{selected.leadDisplayId}</div>
                {selected.leadStage && (
                  <Badge variant="outline" className="capitalize">
                    {selected.leadStage.replace(/_/g, ' ')}
                  </Badge>
                )}
              </div>

              {leadDetail && (
                <div className="space-y-1.5 text-xs text-slate-700">
                  {leadDetail.email && (
                    <div>
                      <span className="text-slate-500">Email: </span>
                      {leadDetail.email}
                    </div>
                  )}
                  {leadDetail.source && (
                    <div>
                      <span className="text-slate-500">Source: </span>
                      {leadDetail.source}
                    </div>
                  )}
                  {leadDetail.temperature && (
                    <div>
                      <span className="text-slate-500">Temperature: </span>
                      {leadDetail.temperature}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
