'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';
import { useCollectionAging } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

const RISK_COLORS: Record<string, string> = {
  LOW: '#86efac',
  MEDIUM: '#fde68a',
  HIGH: '#f97316',
  CRITICAL: '#dc2626',
};

function formatCr(paise: number) {
  if (paise === 0) return '₹0';
  const crore = paise / 100 / 10_000_000;
  if (crore >= 1) return `₹${crore.toFixed(1)} Cr`;
  const lakh = paise / 100 / 100_000;
  if (lakh >= 1) return `₹${lakh.toFixed(0)} L`;
  return `₹${(paise / 100).toFixed(0)}`;
}

export function CollectionAging() {
  const { data, isLoading } = useCollectionAging();

  if (isLoading || !data) {
    return (
      <DashboardWidgetCard title="Collection Aging">
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      </DashboardWidgetCard>
    );
  }

  const chartData = data.buckets.filter((b) => b.amountPaise > 0).map((b) => ({
    name: b.label,
    value: b.amountPaise,
    risk: b.riskStatus,
  }));

  return (
    <DashboardWidgetCard title="Collection Aging" subtitle={`${formatCr(data.totalOverduePaise)} overdue`}>
      <div className="flex items-center gap-4">
        <ResponsiveContainer width={100} height={100}>
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={30} outerRadius={48} dataKey="value" strokeWidth={1}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={RISK_COLORS[d.risk] ?? '#d1d5db'} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => [typeof v === 'number' ? formatCr(v) : v, '']} />
          </PieChart>
        </ResponsiveContainer>

        <div className="flex flex-col gap-1.5 flex-1">
          {data.buckets.map((b) => (
            <div key={b.label} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full inline-block"
                  style={{ background: RISK_COLORS[b.riskStatus] ?? '#d1d5db' }}
                />
                <span className="text-muted-foreground">{b.label}</span>
              </span>
              <span className={cn(
                'font-medium tabular-nums',
                b.riskStatus === 'CRITICAL' ? 'text-red-600' :
                b.riskStatus === 'HIGH'     ? 'text-orange-600' : '',
              )}>
                {formatCr(b.amountPaise)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </DashboardWidgetCard>
  );
}
