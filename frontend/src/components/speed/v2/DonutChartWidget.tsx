'use client';
import { motion } from 'framer-motion';

export default function DonutChartWidget({
  title,
  data,
  nav_path: navPath,
}: {
  title: string;
  data: { name: string; value: number; color?: string }[];
  nav_path?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const colors = data.map((d) => d.color || '#e5e5ea');
  const cx = 80, cy = 80, r = 55, sw = 20;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const slices = data.map((d, i) => {
    const pct = d.value / total;
    const len = pct * circ;
    const dash = `${len} ${circ - len}`;
    const dashOffset = -offset;
    offset += len;
    return { ...d, pct: (pct * 100).toFixed(1), dash, dashOffset, color: colors[i] };
  });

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
      <div className="flex items-center gap-6">
        <div className="relative shrink-0">
          <svg width={160} height={160} viewBox="0 0 160 160">
            {slices.map((s, i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill="none"
                stroke={s.color} strokeWidth={sw}
                strokeDasharray={s.dash}
                strokeDashoffset={s.dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                className="transition-all duration-500 ease-out" />
            ))}
            <circle cx={cx} cy={cy} r={r - sw / 2} fill="white" />
            <text x={cx} y={cy - 6} textAnchor="middle" fontSize={26} fontWeight={600}
              fill="#1d1d1f">{total}</text>
            <text x={cx} y={cy + 12} textAnchor="middle" fontSize={10} fill="#86868b">
              Total
            </text>
          </svg>
        </div>
        <div className="space-y-1.5">
          {data.map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color || '#e5e5ea' }} />
              <span className="text-xs" style={{ color: '#1d1d1f' }}>{d.name}</span>
              <span className="ml-auto text-xs font-medium" style={{ color: '#86868b' }}>
                {d.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
