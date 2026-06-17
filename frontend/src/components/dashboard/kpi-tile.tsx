'use client';

import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiTileProps {
  label: string;
  value: string;
  icon: LucideIcon;
  /**
   * "default" — neutral card.
   * "red"     — primary hero metric (conversion / bookings).
   * "yellow"  — energy accent (top performer / hot leads).
   */
  variant?: 'default' | 'red' | 'yellow';
  /** Sub-label under the value, e.g. "vs last week". Optional. */
  hint?: string;
  /** Numeric delta vs comparison period. Positive shows ↑ in green, negative ↓ in red. */
  delta?: number;
  /** What unit to show next to the delta: "pt" (percentage points), "%", or plain. */
  deltaUnit?: 'pt' | '%' | '';
}

const VARIANT_STYLES: Record<
  NonNullable<KpiTileProps['variant']>,
  { card: string; icon: string; iconBg: string }
> = {
  default: {
    card: 'border-neutral-200 bg-white',
    icon: 'text-neutral-500',
    iconBg: 'bg-neutral-100',
  },
  red: {
    card: 'border-brand-red-200 bg-gradient-to-br from-brand-red-50/80 to-white',
    icon: 'text-brand-red-700',
    iconBg: 'bg-brand-red-100',
  },
  yellow: {
    card: 'border-brand-yellow-200 bg-gradient-to-br from-brand-yellow-50 to-white',
    icon: 'text-brand-yellow-700',
    iconBg: 'bg-brand-yellow-100',
  },
};

export function KpiTile({
  label,
  value,
  icon: Icon,
  variant = 'default',
  hint,
  delta,
  deltaUnit = '',
}: KpiTileProps) {
  const v = VARIANT_STYLES[variant];
  const deltaPositive = delta != null && delta > 0;
  const deltaNegative = delta != null && delta < 0;
  const deltaNeutral = delta === 0;

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
        v.card,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
          {label}
        </p>
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            v.iconBg,
          )}
        >
          <Icon className={cn('size-4', v.icon)} />
        </div>
      </div>

      <p className="font-display mt-3 text-4xl leading-none font-semibold tracking-tight text-neutral-900 tabular-nums sm:text-[44px]">
        {value}
      </p>

      <div className="mt-3 flex h-5 items-center gap-1.5 text-xs">
        {delta != null && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums',
              deltaPositive && 'bg-green-50 text-green-700',
              deltaNegative && 'bg-red-50 text-red-700',
              deltaNeutral && 'bg-neutral-100 text-neutral-600',
            )}
          >
            {deltaPositive && <ArrowUpRight className="size-3" />}
            {deltaNegative && <ArrowDownRight className="size-3" />}
            {deltaPositive ? '+' : ''}
            {delta}
            {deltaUnit}
          </span>
        )}
        {hint && <span className="truncate text-neutral-500">{hint}</span>}
      </div>
    </div>
  );
}
