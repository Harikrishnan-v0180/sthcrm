'use client';

import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import Link from 'next/link';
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
  href?: string;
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
    card: 'bg-card border border-border hover:border-primary/20 hover:shadow-md dark:hover:shadow-primary/5',
    iconWrap: 'bg-secondary',
    icon: 'text-muted-foreground',
    label: 'text-muted-foreground',
    value: 'text-foreground',
    isColored: false,
  },
  red: {
    card: 'bg-primary border-0 shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5',
    iconWrap: 'bg-primary-foreground/20',
    icon: 'text-primary-foreground',
    label: 'text-primary-foreground/80',
    value: 'text-primary-foreground',
    isColored: true,
  },
  yellow: {
    card: 'bg-card border border-border hover:border-primary/20 shadow-md',
    iconWrap: 'bg-brand-yellow-400/20',
    icon: 'text-brand-yellow-600 dark:text-brand-yellow-400',
    label: 'text-muted-foreground',
    value: 'text-foreground',
    isColored: false,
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
                  ? 'bg-primary-foreground/25 text-primary-foreground'
                  : deltaNegative
                    ? 'text-primary-foreground/80 bg-black/20'
                    : 'bg-primary-foreground/15 text-primary-foreground/70'
                : deltaPositive
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : deltaNegative
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-secondary text-muted-foreground',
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
          <span
            className={cn(
              'truncate',
              v.isColored ? 'text-primary-foreground/70' : 'text-muted-foreground',
            )}
          >
            {hint}
          </span>
        )}
      </div>

      {v.isColored && (
        <div
          className="bg-primary-foreground/10 pointer-events-none absolute -right-4 -bottom-4 size-24 rounded-full blur-2xl"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
