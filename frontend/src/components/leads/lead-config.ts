import type { LeadStage, LeadTemperature, ProblemDetail } from '@/lib/api/types';
import { AxiosError } from 'axios';

export const STAGE_CONFIG: Record<LeadStage, { label: string; className: string }> = {
  fresh: { label: 'Fresh', className: 'bg-info-50 text-info-600' },
  contacted: { label: 'Contacted', className: 'bg-neutral-100 text-neutral-700' },
  qualified: { label: 'Qualified', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  site_visit_scheduled: {
    label: 'Site Visit Scheduled',
    className: 'bg-brand-yellow-100 text-brand-yellow-700',
  },
  site_visited: { label: 'Site Visited', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  negotiation: { label: 'Negotiation', className: 'bg-brand-red-100 text-brand-red-700' },
  booking: { label: 'Booking', className: 'bg-brand-red-100 text-brand-red-700' },
  booked: { label: 'Booked', className: 'bg-success-50 text-success-700' },
  lost: { label: 'Lost', className: 'bg-neutral-100 text-neutral-500 line-through' },
  junk: { label: 'Junk', className: 'bg-neutral-100 text-neutral-500' },
};

export const TEMPERATURE_CONFIG: Record<LeadTemperature, { label: string; className: string }> = {
  hot: { label: 'Hot', className: 'bg-brand-red-100 text-brand-red-700' },
  warm: { label: 'Warm', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  cold: { label: 'Cold', className: 'bg-info-50 text-info-600' },
};

export const LEAD_SOURCES = [
  '99acres',
  'MagicBricks',
  'Housing.com',
  'Facebook Lead Ads',
  'Google Ads',
  'Walk-in',
  'Reference',
  'Channel Partner',
  'Cold Call',
  'Website',
  'Other',
];

export function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatBudget(paise: number | null): string {
  if (paise === null) return '\u2014';
  const rupees = paise / 100;
  if (rupees >= 10000000) return `\u20B9${(rupees / 10000000).toFixed(2)} Cr`;
  if (rupees >= 100000) return `\u20B9${(rupees / 100000).toFixed(2)} L`;
  return `\u20B9${rupees.toLocaleString('en-IN')}`;
}

export function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}
