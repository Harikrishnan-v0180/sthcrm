'use client';

import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiTileProps {
  label: string;
  value: string;
  icon: LucideIcon;
  /**
   * "default"  — clean slate card (neutral metrics)
   * "red"      — indigo hero gradient (primary metrics: bookings, revenue)
   * "yellow"   — amber gradient (achievement: hot leads, performance)
   */
  variant?: 'default' | 'red' | 'yellow';
  hint?: string;
  delta?: number;
  deltaUnit?: 'pt' | '%' | '';
}

type VariantKey = NonNullable<KpiTileProps['variant']>;

interface VariantStyle {
  card: string;
  iconWrap: string;
  icon: string;
  label: string;
  value: string;
  isColored: boolean;
}

const VARIANTS: Record<VariantKey, VariantStyle> = {
  default: {
    card: 'bg-white border border-slate-200 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5',
    iconWrap: 'bg-slate-100',
    icon: 'text-slate-500',
    label: 'text-slate-500',
    value: 'text-slate-900',
    isColored: false,
  },
  red: {
    card: 'bg-gradient-to-br from-indigo-600 to-violet-600 border-0 shadow-lg shadow-indigo-500/30 hover:shadow-xl hover:shadow-indigo-500/40 hover:-translate-y-0.5',
    iconWrap: 'bg-white/20',
    icon: 'text-white',
    label: 'text-indigo-200',
    value: 'text-white',
    isColored: true,
  },
  yellow: {
    card: 'bg-gradient-to-br from-amber-500 to-orange-500 border-0 shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 hover:-translate-y-0.5',
    iconWrap: 'bg-white/20',
    icon: 'text-white',
    label: 'text-amber-100',
    value: 'text-white',
    isColored: true,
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
  const v = VARIANTS[variant];
  const deltaPositive = delta != null && delta > 0;
  const deltaNegative = delta != null && delta < 0;
  const deltaNeutral = delta === 0;

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-2xl p-5 transition-all duration-200',
        v.card,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-xs font-semibold tracking-wider uppercase', v.label)}>{label}</p>
        <div
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', v.iconWrap)}
        >
          <Icon className={cn('size-4', v.icon)} />
        </div>
      </div>

      <p
        className={cn(
          'font-display mt-3 text-[2.75rem] leading-none font-bold tracking-tight tabular-nums',
          v.value,
        )}
      >
        {value}
      </p>

      <div className="mt-3 flex h-5 items-center gap-1.5 text-xs">
        {delta != null && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums',
              v.isColored
                ? deltaPositive
                  ? 'bg-white/25 text-white'
                  : deltaNegative
                    ? 'bg-black/20 text-white/80'
                    : 'bg-white/15 text-white/70'
                : deltaPositive
                  ? 'bg-emerald-50 text-emerald-700'
                  : deltaNegative
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100 text-slate-500',
            )}
          >
            {deltaPositive && <ArrowUpRight className="size-3" />}
            {deltaNegative && <ArrowDownRight className="size-3" />}
            {deltaNeutral && <Minus className="size-3" />}
            {deltaPositive ? '+' : ''}
            {delta}
            {deltaUnit}
          </span>
        )}
        {hint && (
          <span className={cn('truncate', v.isColored ? 'text-white/60' : 'text-slate-400')}>
            {hint}
          </span>
        )}
      </div>

      {v.isColored && (
        <div
          className="pointer-events-none absolute -right-4 -bottom-4 size-24 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
