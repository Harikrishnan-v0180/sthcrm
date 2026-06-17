import type { VisitStatus, VisitOutcome } from '@/lib/api/types';

export const VISIT_STATUS_CONFIG: Record<VisitStatus, { label: string; className: string }> = {
  scheduled: { label: 'Scheduled', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  confirmed: { label: 'Confirmed', className: 'bg-brand-red-100 text-brand-red-700' },
  done: { label: 'Done', className: 'bg-success-50 text-success-700' },
  no_show: { label: 'No Show', className: 'bg-neutral-100 text-neutral-500' },
  cancelled: { label: 'Cancelled', className: 'bg-neutral-100 text-neutral-500 line-through' },
  rescheduled: { label: 'Rescheduled', className: 'bg-info-50 text-info-600' },
};

export const VISIT_OUTCOME_CONFIG: Record<VisitOutcome, { label: string; className: string }> = {
  booked: { label: 'Booked', className: 'bg-success-50 text-success-700' },
  negotiation: { label: 'Negotiation', className: 'bg-brand-red-100 text-brand-red-700' },
  not_interested: { label: 'Not Interested', className: 'bg-neutral-100 text-neutral-500' },
  will_revisit: { label: 'Will Revisit', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  undecided: { label: 'Undecided', className: 'bg-info-50 text-info-600' },
};

export function formatVisitTime(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
  });
}
