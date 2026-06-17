import type {
  CPStatus,
  CommissionType,
  CommissionPayableOn,
  CommissionStatus,
} from '@/lib/api/types';

export const CP_STATUS_CONFIG: Record<CPStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-success-50 text-success-700' },
  inactive: { label: 'Inactive', className: 'bg-neutral-100 text-neutral-500' },
  blacklisted: { label: 'Blacklisted', className: 'bg-brand-red-100 text-brand-red-700' },
};

export const COMMISSION_TYPE_CONFIG: Record<CommissionType, { label: string }> = {
  percentage: { label: 'Percentage (%)' },
  fixed: { label: 'Fixed Amount' },
};

export const COMMISSION_PAYABLE_ON_CONFIG: Record<CommissionPayableOn, { label: string }> = {
  booking: { label: 'On Booking' },
  registration: { label: 'On Registration' },
  possession: { label: 'On Possession' },
};

export const COMMISSION_STATUS_CONFIG: Record<
  CommissionStatus,
  { label: string; className: string }
> = {
  accrued: { label: 'Accrued', className: 'bg-info-50 text-info-600' },
  payable: { label: 'Payable', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  paid: { label: 'Paid', className: 'bg-success-50 text-success-700' },
  cancelled: { label: 'Cancelled', className: 'bg-neutral-100 text-neutral-500' },
};
