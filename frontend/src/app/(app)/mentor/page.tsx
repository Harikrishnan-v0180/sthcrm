'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Menu, MessageSquarePlus, Sparkles, Trash2 } from 'lucide-react';
import { mentorApi } from '@/lib/api/client';
import type { MentorSessionResponse, MentorToolCall } from '@/lib/api/types';
import { MentorChat } from '@/components/mentor/mentor-chat';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery({
    queryKey: ['mentor-sessions'],
    queryFn: () => mentorApi.listSessions().then((r) => r.data),
  });

  useEffect(() => {
    if (!activeId && sessions.length > 0) {
      setActiveId(sessions[0].id);
    }
  }, [sessions, activeId]);

  const createMutation = useMutation({
    mutationFn: () => mentorApi.createSession().then((r) => r.data),
    onSuccess: (s) => {
      queryClient.invalidateQueries({ queryKey: ['mentor-sessions'] });
      setActiveId(s.id);
    },
    onError: () => toast.error('Could not create a new chat'),
  });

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
      activeId
        ? mentorApi.getSessionMessages(activeId).then((r) => r.data)
        : Promise.resolve([]),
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
    [persistedMessages]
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
          'flex w-64 shrink-0 flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white',
          'fixed inset-y-0 left-0 z-50 sm:relative sm:inset-auto sm:z-auto',
          sidebarOpen ? 'flex' : 'hidden sm:flex'
        )}
      >
        <div className="border-b border-neutral-200 p-2">
          <Button
            onClick={() => createMutation.mutate()}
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
              <Loader2 className="size-4 animate-spin text-neutral-400" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-neutral-500">
              No chats yet. Click <span className="font-medium">New chat</span> to start.
            </p>
          ) : (
            sessions.map((s: MentorSessionResponse) => (
              <div
                key={s.id}
                onClick={() => {
                  setActiveId(s.id);
                  setSidebarOpen(false);
                }}
                className={cn(
                  'group flex cursor-pointer items-start justify-between gap-1 rounded-md px-2 py-2 text-xs hover:bg-neutral-50',
                  s.id === activeId && 'bg-brand-yellow-50'
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-neutral-900">{s.title}</div>
                  <div className="text-[10px] text-neutral-400">{relTime(s.updatedAt)}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete chat "${s.title}"?`)) deleteMutation.mutate(s.id);
                  }}
                  aria-label="Delete chat"
                  className="hover:text-brand-red-600 opacity-0 transition-opacity group-hover:opacity-100"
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
            className="flex size-9 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 sm:hidden"
          >
            <Menu className="size-4" />
          </button>
          <div className="bg-brand-yellow-100 text-brand-yellow-700 flex size-9 items-center justify-center rounded-lg">
            <Sparkles className="size-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">
              STH Mentor
            </h1>
            <p className="hidden text-xs text-neutral-600 sm:block sm:text-sm">
              Your AI assistant across every CRM module — chats are private to you and persist.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          {activeId === null ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Sparkles className="mb-2 size-8 text-neutral-300" />
              <p className="text-sm text-neutral-500">
                Click <span className="font-medium">New chat</span> to start asking questions.
              </p>
            </div>
          ) : messagesLoading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="size-6 animate-spin text-neutral-400" />
            </div>
          ) : (
            <MentorChat
              key={activeId}
              variant="page"
              sessionId={activeId}
              initialMessages={initialMessages}
              onFirstSend={() =>
                queryClient.invalidateQueries({ queryKey: ['mentor-sessions'] })
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
