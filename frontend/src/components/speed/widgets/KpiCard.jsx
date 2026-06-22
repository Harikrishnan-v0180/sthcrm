'use client';
import { useRouter } from 'next/navigation';
import { Activity, TrendingUp, TrendingDown, Users, DollarSign, Package } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

function useCountUp(end, duration = 1000) {
  const [value, setValue] = useState(0);
  const prevEnd = useRef(end);
  const frameRef = useRef(null);
  useEffect(() => {
    if (end === prevEnd.current) return;
    prevEnd.current = end;
    const startTime = performance.now();
    const startVal = value;
    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (end - startVal) * eased));
      if (progress < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, [end, duration]);
  return value;
}

const COLOR_MAP = {
  indigo: { text: 'text-indigo-400', bg: 'bg-indigo-500/10', spark: '#6366f1' },
  emerald: { text: 'text-emerald-400', bg: 'bg-emerald-500/10', spark: '#10b981' },
  red: { text: 'text-red-400', bg: 'bg-red-500/10', spark: '#ef4444' },
  amber: { text: 'text-amber-400', bg: 'bg-amber-500/10', spark: '#f59e0b' },
  purple: { text: 'text-purple-400', bg: 'bg-purple-500/10', spark: '#8b5cf6' },
  cyan: { text: 'text-cyan-400', bg: 'bg-cyan-500/10', spark: '#06b6d4' },
};

export default function KpiCard({
  metric,
  title,
  value: passValue,
  rawData,
  trend,
  change,
  is_positive,
  color = 'indigo',
  nav_path,
}) {
  const router = useRouter();
  let displayValue = '—';
  let growth = change ?? null;
  let isPositive = is_positive ?? true;
  let Icon = Activity;

  const palette = COLOR_MAP[color] ?? COLOR_MAP.indigo;

  const rawMetric = passValue ?? rawData?.[metric];

  if (passValue !== undefined) {
    displayValue = String(passValue);
  } else if (rawData && metric === 'revenue') {
    const v = rawData.revenue / 10000000;
    displayValue = `₹${v.toFixed(1)} Cr`;
    growth = growth ?? '+24.6%';
    Icon = TrendingUp;
  } else if (metric === 'bookings' || metric === 'total_bookings') {
    displayValue = String(rawData?.total_bookings ?? rawData?.projects?.length ?? '—');
    growth = growth ?? '+18%';
    Icon = Users;
  } else if (metric === 'collections') {
    const v = rawData.collections / 10000000;
    displayValue = `₹${v.toFixed(1)} Cr`;
    growth = growth ?? '+31.3%';
    Icon = DollarSign;
  } else if (metric === 'units_sold' || metric === 'leads' || metric === 'active_projects') {
    displayValue = String(rawMetric ?? '—');
    Icon = trend >= 0 ? TrendingUp : TrendingDown;
  } else {
    Icon = Package;
  }

  if (growth?.startsWith('-')) isPositive = false;

  const numericValue = typeof rawMetric === 'number' ? rawMetric : 0;
  const animatedValue = useCountUp(numericValue, 800);
  const isNumericMetric =
    typeof rawMetric === 'number' && !['revenue', 'collections'].includes(metric);
  const finalDisplay = isNumericMetric ? animatedValue.toLocaleString() : displayValue;

  const clickable = !!nav_path;

  return (
    <div
      className={`card-premium group relative flex h-full flex-col justify-between overflow-hidden p-5 ${clickable ? 'cursor-pointer' : ''}`}
      onClick={() => nav_path && router.push(nav_path)}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative z-10 mb-4 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${palette.bg} transition-transform duration-300 group-hover:scale-110`}
        >
          <Icon size={16} className={palette.text} />
        </div>
        <h4 className="truncate text-sm font-medium text-[var(--foreground-secondary)]">
          {title || metric?.replace(/_/g, ' ')}
        </h4>
      </div>
      <div className="relative z-10 flex items-end justify-between">
        <div>
          <div
            className={`value-premium text-2xl text-white md:text-3xl ${isNumericMetric ? 'tabular-nums' : ''}`}
          >
            {finalDisplay}
          </div>
          {growth && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium">
              <span
                className={`flex items-center gap-0.5 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}
              >
                {isPositive ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                {growth}
              </span>
              <span className="text-[var(--foreground-muted)]">vs last period</span>
            </div>
          )}
        </div>
        <div className="h-8 w-16 opacity-50 transition-all duration-500 group-hover:opacity-100">
          <svg viewBox="0 0 100 30" className="h-full w-full" preserveAspectRatio="none">
            <path
              d={
                isPositive
                  ? 'M0,25 C20,15 30,28 50,15 C70,5 80,18 100,2'
                  : 'M0,5 C20,15 30,2 50,15 C70,25 80,12 100,20'
              }
              fill="none"
              stroke={palette.spark}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={
                isPositive
                  ? 'M0,25 C20,15 30,28 50,15 C70,5 80,18 100,2 L100,30 L0,30 Z'
                  : 'M0,5 C20,15 30,2 50,15 C70,25 80,12 100,20 L100,30 L0,30 Z'
              }
              fill={palette.spark}
              fillOpacity="0.08"
            />
          </svg>
        </div>
      </div>
      {nav_path && (
        <div className="absolute right-4 bottom-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="text-[10px] font-medium text-indigo-400">View →</span>
        </div>
      )}
    </div>
  );
}
