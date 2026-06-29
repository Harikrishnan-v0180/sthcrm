'use client';

import { cn } from '@/lib/utils';

interface DashboardWidgetCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  headerAction?: React.ReactNode;
  noPadding?: boolean;
  /** When true the card is a clickable target — adds pointer cursor and focus ring */
  clickable?: boolean;
}

/**
 * Premium shared card wrapper for all dashboard widgets.
 * Consistent border-radius, shadow, hover elevation and transition
 * are applied here so every dashboard card looks the same.
 */
export function DashboardWidgetCard({
  title,
  subtitle,
  children,
  className,
  headerAction,
  noPadding = false,
  clickable = false,
}: DashboardWidgetCardProps) {
  return (
    <div
      className={cn(
        // Base surface
        'min-w-0 rounded-2xl border border-slate-200/70 bg-white',
        // Soft low-elevation shadow
        'shadow-[0_2px_12px_rgba(15,23,42,0.05)]',
        // Consistent hover: lift 2px, deeper shadow, light violet border
        'transition-[transform,box-shadow,border-color] duration-200 ease-out',
        'hover:-translate-y-0.5 hover:border-primary/20',
        'hover:shadow-[0_8px_32px_rgba(91,92,235,0.10)]',
        // Keyboard focus
        clickable && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2',
        // Respect reduced-motion
        'motion-reduce:translate-y-0 motion-reduce:transition-none',
        className,
      )}
    >
      {/* Card header */}
      <div className="flex min-w-0 items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words text-sm font-semibold leading-tight text-foreground">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {headerAction && (
          <div className="shrink-0">{headerAction}</div>
        )}
      </div>

      {/* Card body */}
      <div className={cn('min-w-0', noPadding ? '' : 'px-5 pb-5')}>
        {children}
      </div>
    </div>
  );
}
