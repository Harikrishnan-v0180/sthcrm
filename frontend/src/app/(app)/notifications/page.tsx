'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api/client';
import { getNotificationConfig } from '@/lib/notification-config';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCheck, Loader2, Settings, BellOff, X } from 'lucide-react';
import type { NotificationResponse, SnoozeRequest } from '@/lib/api/types';

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const seconds = Math.floor((now - then) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', page],
    queryFn: () => notificationsApi.list(page, 20).then((res) => res.data),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SnoozeRequest }) =>
      notificationsApi.snooze(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.dismiss(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const isNudge = (type: string) => type.startsWith('nudge_');

  function handleClick(notification: NotificationResponse) {
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }
    if (notification.entityType && notification.entityId) {
      const config = getNotificationConfig(notification.type);
      router.push(config.getEntityUrl(notification.entityId));
    }
  }

  const notifications = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">Notifications</h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">Stay updated on your leads and tasks</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
          >
            <CheckCheck className="mr-2 size-4" />
            <span className="hidden sm:inline">Mark all read</span>
            <span className="sm:hidden">Read all</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/notifications/preferences')}
          >
            <Settings className="mr-2 size-4" />
            <span>Preferences</span>
          </Button>
        </div>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-neutral-400" />
          </div>
        ) : notifications.length === 0 ? (
          <p className="py-16 text-center text-sm text-neutral-500">No notifications yet</p>
        ) : (
          <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
            {notifications.map((n) => {
              const config = getNotificationConfig(n.type);
              const Icon = config.icon;
              return (
                <button
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50 ${
                    !n.isRead ? 'bg-blue-50/30' : ''
                  }`}
                >
                  <div
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 ${config.color}`}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm ${n.isRead ? 'text-neutral-600' : 'font-medium text-neutral-900'}`}
                    >
                      {n.title}
                    </p>
                    {n.body && <p className="mt-0.5 text-sm text-neutral-500">{n.body}</p>}
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-xs text-neutral-400">{timeAgo(n.createdAt)}</span>
                      {n.snoozedUntil && new Date(n.snoozedUntil) > new Date() && (
                        <Badge variant="secondary" className="text-[10px]">
                          Snoozed
                        </Badge>
                      )}
                      {isNudge(n.type) && !n.isDismissed && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              snoozeMutation.mutate({ id: n.id, data: { duration: '1h' } });
                            }}
                            className="rounded border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 hover:bg-neutral-100"
                          >
                            <BellOff className="mr-0.5 inline size-3" />1h
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              snoozeMutation.mutate({ id: n.id, data: { duration: '4h' } });
                            }}
                            className="rounded border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 hover:bg-neutral-100"
                          >
                            4h
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              snoozeMutation.mutate({ id: n.id, data: { duration: '24h' } });
                            }}
                            className="rounded border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 hover:bg-neutral-100"
                          >
                            24h
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              dismissMutation.mutate(n.id);
                            }}
                            className="rounded border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <X className="mr-0.5 inline size-3" />Dismiss
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {!n.isRead && (
                    <span className="bg-brand-red-500 mt-2 size-2 shrink-0 rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-neutral-500">
              Page {page + 1} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
