import type { TaskType, TaskStatus } from '@/lib/api/types';

export const TASK_TYPE_CONFIG: Record<TaskType, { label: string; className: string }> = {
  followup_call: { label: 'Call', className: 'bg-info-50 text-info-600' },
  followup_whatsapp: { label: 'WhatsApp', className: 'bg-success-50 text-success-700' },
  followup_meeting: { label: 'Meeting', className: 'bg-purple-50 text-purple-600' },
  site_visit: { label: 'Site Visit', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  custom: { label: 'Task', className: 'bg-neutral-100 text-neutral-600' },
};

export const TASK_STATUS_CONFIG: Record<TaskStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  done: { label: 'Done', className: 'bg-success-50 text-success-700' },
  skipped: { label: 'Skipped', className: 'bg-neutral-100 text-neutral-500' },
  overdue: { label: 'Overdue', className: 'bg-brand-red-100 text-brand-red-700' },
};

export function formatTaskTime(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  const date = new Date(dateStr);
  const now = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const time = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  if (date.toDateString() === now.toDateString()) {
    return `Today ${time}`;
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow ${time}`;
  }
  const dayMonth = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${dayMonth} ${time}`;
}
