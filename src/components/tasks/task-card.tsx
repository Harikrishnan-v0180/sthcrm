'use client';

import Link from 'next/link';
import {
  Phone,
  MessageCircle,
  Users,
  MapPin,
  ClipboardList,
  Clock,
  CalendarDays,
  UserRound,
  Archive,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TaskResponse, TaskType } from '@/lib/api/types';
import { TASK_TYPE_CONFIG, TASK_STATUS_CONFIG, formatTaskTime } from './task-config';

const TASK_TYPE_ICONS: Record<TaskType, React.ElementType> = {
  followup_call: Phone,
  followup_whatsapp: MessageCircle,
  followup_meeting: Users,
  site_visit: MapPin,
  custom: ClipboardList,
};

interface TaskCardProps {
  task: TaskResponse;
  onComplete?: () => void;
  onSkip?: () => void;
  onReschedule?: () => void;
  onArchive?: () => void;
}

function getDueStatus(dueBy: string, status: TaskResponse['status']) {
  if (status === 'done' || status === 'skipped') return null;
  const due = new Date(dueBy);
  const now = new Date();
  const ms = due.getTime() - now.getTime();
  const hours = ms / (1000 * 60 * 60);

  if (ms < 0) {
    const hoursLate = Math.abs(hours);
    const text =
      hoursLate < 24
        ? `${Math.max(1, Math.round(hoursLate))}h overdue`
        : `${Math.round(hoursLate / 24)}d overdue`;
    return { text, className: 'bg-brand-red-50 text-brand-red-700' };
  }
  if (hours < 24 && due.toDateString() === now.toDateString()) {
    return { text: 'Due today', className: 'bg-brand-yellow-100 text-brand-yellow-700' };
  }
  if (hours < 48) {
    return { text: 'Due tomorrow', className: 'bg-info-50 text-info-600' };
  }
  return null;
}

export function TaskCard({ task, onComplete, onSkip, onReschedule, onArchive }: TaskCardProps) {
  const typeConfig = TASK_TYPE_CONFIG[task.type];
  const statusConfig = TASK_STATUS_CONFIG[task.status];
  const TypeIcon = TASK_TYPE_ICONS[task.type];
  const dueStatus = getDueStatus(task.dueBy, task.status);
  const isActionable = task.status === 'pending' || task.status === 'overdue';

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border p-3 transition-all duration-200 hover:shadow-sm sm:p-4',
        task.status === 'overdue'
          ? 'border-brand-red-200 bg-brand-red-50/30'
          : task.status === 'done'
            ? 'border-success-200 bg-success-50/30 opacity-80'
            : task.status === 'skipped'
              ? 'border-neutral-200 bg-neutral-50 opacity-70'
              : 'border-neutral-200 bg-white',
      )}
    >
      {/* Type Icon */}
      <div
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg',
          typeConfig.className,
        )}
      >
        <TypeIcon className="size-4" />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-neutral-900">{task.title}</p>
            <Link
              href={`/leads/${task.leadId}`}
              className="mt-0.5 inline-block text-xs text-neutral-500 hover:text-neutral-700"
            >
              {task.leadName} &middot; {task.leadDisplayId}
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase',
                statusConfig.className,
              )}
            >
              {statusConfig.label}
            </span>
            {onArchive && (
              <button
                type="button"
                onClick={onArchive}
                aria-label="Archive task"
                title="Archive task"
                className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <Archive className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {task.description && (
          <p className="mt-1.5 line-clamp-2 text-xs text-neutral-600">{task.description}</p>
        )}

        {/* Meta row: scheduled time / due-status pill / assignee */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-neutral-500">
          <span className="flex items-center gap-1">
            <Clock className="size-3" />
            {formatTaskTime(task.scheduledFor)}
          </span>

          {dueStatus && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium',
                dueStatus.className,
              )}
            >
              <CalendarDays className="size-3" />
              {dueStatus.text}
            </span>
          )}

          <span className="flex items-center gap-1 text-neutral-600">
            <UserRound className="size-3" />
            {task.assignedUserName}
          </span>

          {task.completionNotes && (
            <span className="line-clamp-1 text-neutral-400 italic">
              &ldquo;{task.completionNotes.slice(0, 80)}&rdquo;
            </span>
          )}
        </div>

        {/* Action buttons */}
        {isActionable && (onComplete || onSkip || onReschedule) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {onComplete && (
              <button
                onClick={onComplete}
                className="bg-success-50 text-success-700 hover:bg-success-100 active:bg-success-200 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
              >
                Complete
              </button>
            )}
            {onReschedule && (
              <button
                onClick={onReschedule}
                className="bg-info-50 text-info-600 hover:bg-info-100 active:bg-info-200 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
              >
                Reschedule
              </button>
            )}
            {onSkip && (
              <button
                onClick={onSkip}
                className="rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-200 active:bg-neutral-300"
              >
                Skip
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
