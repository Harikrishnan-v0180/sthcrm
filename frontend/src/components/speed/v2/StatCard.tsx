'use client';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

function TrendIcon({ trend }: { trend?: string }) {
  if (trend === 'up') return <TrendingUp size={14} className="text-emerald-500" />;
  if (trend === 'down') return <TrendingDown size={14} className="text-red-500" />;
  return <Minus size={14} className="text-neutral-300" />;
}

export default function StatCard({
  title,
  value,
  change,
  trend,
  subtitle,
  accent,
  nav_path: navPath,
}: {
  title: string;
  value: string;
  change?: string;
  trend?: string;
  subtitle?: string;
  accent?: string;
  nav_path?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
      }}
      onClick={() => {
        if (navPath) window.location.href = navPath;
      }}
      className="group cursor-pointer rounded-[32px] bg-white p-6 transition-all duration-200 hover:shadow-lg"
      style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wide uppercase" style={{ color: '#86868b' }}>
          {title}
        </p>
        {change && (
          <div className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: trend === 'up' ? '#ecfdf5' : trend === 'down' ? '#fef2f2' : '#f5f5f7',
              color: trend === 'up' ? '#059669' : trend === 'down' ? '#dc2626' : '#86868b',
            }}
          >
            <TrendIcon trend={trend} />
            {change}
          </div>
        )}
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight" style={{ color: '#1d1d1f' }}>
        {value}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs" style={{ color: '#a1a1a6' }}>{subtitle}</p>
      )}
    </motion.div>
  );
}
