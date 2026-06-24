'use client';
import { motion } from 'framer-motion';

export default function FunnelChartWidget({
  title,
  data,
  nav_path: navPath,
}: {
  title: string;
  data: { stages: { name: string; count: number; conversion_pct?: number }[] };
  nav_path?: string;
}) {
  const stages = data.stages || [];
  const maxCount = Math.max(...stages.map((s) => s.count), 1);
  const accentColor = 'var(--dash-accent)';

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
      <div className="space-y-2">
        {stages.map((stage, i) => {
          const pct = (stage.count / maxCount) * 100;
          const barColor = i === 0
            ? accentColor
            : `color-mix(in srgb, ${accentColor} ${100 - i * 12}%, #e5e5ea)`;
          return (
            <div key={i} className="flex items-center gap-3">
              <span className="w-24 text-right text-xs font-medium truncate" style={{ color: '#1d1d1f' }}>
                {stage.name}
              </span>
              <div className="relative flex-1 h-8 rounded-md overflow-hidden"
                style={{ backgroundColor: '#f5f5f7' }}>
                <div
                  className="h-full rounded-md transition-all duration-500 ease-out"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: barColor,
                    opacity: 0.85,
                  }}
                />
              </div>
              <span className="w-14 text-right text-xs font-semibold" style={{ color: '#1d1d1f' }}>
                {stage.count}
              </span>
              {stage.conversion_pct !== undefined && i < stages.length - 1 && (
                <span className="w-12 text-right text-[10px]" style={{ color: '#86868b' }}>
                  {stage.conversion_pct}%
                </span>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
