'use client';

import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api/client';
import { getNotificationConfig } from '@/lib/notification-config';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CheckCheck, Loader2, BellOff, X } from 'lucide-react';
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

interface NotificationDropdownProps {
  onClose: () => void;
}

export function NotificationDropdown({ onClose }: NotificationDropdownProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications-recent'],
    queryFn: () => notificationsApi.list(0, 5).then((res) => res.data),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-recent'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-recent'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SnoozeRequest }) =>
      notificationsApi.snooze(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-recent'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.dismiss(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-recent'] });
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
    onClose();
  }

  const notifications = data?.content ?? [];

  return (
    <div className="w-80">
      <div className="flex items-center justify-between px-4 py-3">
        <h3 className="text-sm font-semibold text-neutral-900">Notifications</h3>
        <button
          onClick={() => markAllReadMutation.mutate()}
          disabled={markAllReadMutation.isPending}
          className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-700"
        >
          <CheckCheck className="size-3.5" />
          Mark all read
        </button>
      </div>
      <Separator />
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="size-5 animate-spin text-neutral-400" />
        </div>
      ) : notifications.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No notifications</p>
      ) : (
        <div className="max-h-80 overflow-y-auto">
          {notifications.map((n) => {
            const config = getNotificationConfig(n.type);
            const Icon = config.icon;
            return (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-neutral-50"
              >
                <Icon className={`mt-0.5 size-4 shrink-0 ${config.color}`} />
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm ${n.isRead ? 'text-neutral-500' : 'font-medium text-neutral-900'}`}
                  >
                    {n.title}
                  </p>
                  {n.body && <p className="mt-0.5 truncate text-xs text-neutral-500">{n.body}</p>}
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs text-neutral-400">{timeAgo(n.createdAt)}</span>
                    {isNudge(n.type) && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            snoozeMutation.mutate({ id: n.id, data: { duration: '1h' } });
                          }}
                          className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-100"
                          title="Snooze 1h"
                        >
                          <BellOff className="inline size-3 mr-0.5" />1h
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            snoozeMutation.mutate({ id: n.id, data: { duration: '4h' } });
                          }}
                          className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-100"
                          title="Snooze 4h"
                        >
                          4h
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dismissMutation.mutate(n.id);
                          }}
                          className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-100"
                          title="Dismiss"
                        >
                          <X className="inline size-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {!n.isRead && (
                  <span className="bg-brand-red-500 mt-1.5 size-2 shrink-0 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      )}
      <Separator />
      <div className="p-2">
        <Button
          variant="ghost"
          className="w-full text-sm"
          onClick={() => {
            router.push('/notifications');
            onClose();
          }}
        >
          View all notifications
        </Button>
      </div>
    </div>
  );
}
