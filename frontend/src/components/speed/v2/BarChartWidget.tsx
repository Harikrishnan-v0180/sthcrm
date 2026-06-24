'use client';
import { motion } from 'framer-motion';

export default function BarChartWidget({
  title,
  data,
  nav_path: navPath,
}: {
  title: string;
  data: { labels: string[]; values: number[]; formatter?: string };
  nav_path?: string;
}) {
  const maxVal = Math.max(...(data.values || [1]), 1);
  const formatter = data.formatter || '';

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
      }}
      onClick={() => { if (navPath) window.location.href = navPath; }}
      className="cursor-pointer rounded-[32px] bg-white p-6 transition-all duration-200 hover:shadow-lg"
      style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}
    >
      <p className="mb-4 text-xs font-medium tracking-wide uppercase" style={{ color: '#86868b' }}>
        {title}
      </p>
      <div className="flex items-end gap-1.5" style={{ height: 160 }}>
        {data.labels.map((label, i) => {
          const val = data.values[i] || 0;
          const pct = (val / maxVal) * 100;
          return (
            <div key={i} className="group relative flex flex-1 flex-col items-center justify-end h-full">
              <span className="mb-1 text-[10px] font-medium opacity-0 transition-opacity group-hover:opacity-100" style={{ color: '#1d1d1f' }}>
                {formatter === '₹' ? `₹${val}Cr` : val}
              </span>
              <div
                className="w-full rounded-t-sm transition-all duration-300 hover:opacity-80"
                style={{
                  height: `${Math.max(pct, 2)}%`,
                  backgroundColor: 'var(--dash-accent)',
                  borderRadius: '3px 3px 0 0',
                }}
              />
              <span className="mt-1.5 text-[10px] font-medium truncate w-full text-center" style={{ color: '#86868b' }}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
