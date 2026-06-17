'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { LeaderboardMetric, LeaderboardCycle } from '@/lib/api/types';

const METRIC_OPTIONS: { value: LeaderboardMetric; label: string }[] = [
  { value: 'bookings', label: 'Bookings' },
  { value: 'site_visits', label: 'Site Visits' },
  { value: 'calls_connected', label: 'Calls Connected' },
  { value: 'conversion_rate', label: 'Conversion Rate' },
];

const CYCLE_OPTIONS: { value: LeaderboardCycle; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

interface MetricSelectorProps {
  metric: LeaderboardMetric;
  cycle: LeaderboardCycle;
  onMetricChange: (metric: LeaderboardMetric) => void;
  onCycleChange: (cycle: LeaderboardCycle) => void;
}

export function MetricSelector({
  metric,
  cycle,
  onMetricChange,
  onCycleChange,
}: MetricSelectorProps) {
  return (
    <div className="flex items-center gap-3">
      <Select value={metric} onValueChange={(v) => onMetricChange(v as LeaderboardMetric)}>
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Metric" />
        </SelectTrigger>
        <SelectContent>
          {METRIC_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={cycle} onValueChange={(v) => onCycleChange(v as LeaderboardCycle)}>
        <SelectTrigger className="w-32">
          <SelectValue placeholder="Cycle" />
        </SelectTrigger>
        <SelectContent>
          {CYCLE_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
