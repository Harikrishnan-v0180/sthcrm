'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRevenueLeakage } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

const CATEGORY_COLORS: Record<string, string> = {
  HOT_LEADS:   'text-orange-600 bg-orange-50',
  FOLLOW_UPS:  'text-amber-600 bg-amber-50',
  SITE_VISITS: 'text-sky-600 bg-sky-50',
  PAYMENTS:    'text-red-600 bg-red-50',
};

export function RevenueLeakage() {
  const { data, isLoading } = useRevenueLeakage();

  return (
    <DashboardWidgetCard
      title="Revenue Leakage"
      subtitle={data ? `${data.totalLeakageLeads} at-risk items` : ''}
    >
      {isLoading || !data ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="py-4 text-center text-sm text-muted-foreground">No leakage detected</div>
      ) : (
        <div className="space-y-2">
          {data.items.map((item) => (
            <Link
              key={item.id}
              href={item.drillDownPath}
              className="flex items-center gap-3 rounded-xl border border-border/60 p-3 hover:bg-secondary/60 transition-colors group"
            >
              <span className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-lg text-xs',
                CATEGORY_COLORS[item.category] ?? 'text-muted-foreground bg-secondary',
              )}>
                <AlertTriangle className="size-4" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{item.label}</p>
              </div>
              <span className="text-lg font-bold tabular-nums text-foreground shrink-0">{item.count}</span>
              <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </DashboardWidgetCard>
  );
}
