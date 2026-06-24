'use client';
import { motion } from 'framer-motion';

export default function LineChartWidget({
  title,
  data,
  nav_path: navPath,
}: {
  title: string;
  data: { labels: string[]; datasets: { name: string; values: number[]; color?: string }[] };
  nav_path?: string;
}) {
  const datasets = data.datasets || [];
  const allValues = datasets.flatMap((d) => d.values);
  const maxVal = Math.max(...allValues, 1);
  const w = 400, h = 160, padL = 0, padR = 0, padT = 8, padB = 20;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const labels = data.labels || [];
  const n = labels.length || 1;
  const stepX = chartW / (n - 1 || 1);
  const colors = ['var(--dash-accent)', '#5856d6', '#34c759', '#ff9500'];

  function buildPath(values: number[], color: string) {
    const pts = values.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + chartH - (v / maxVal) * chartH,
    }));
    if (!pts.length) return '';
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const cx = (pts[i - 1].x + pts[i].x) / 2;
      d += ` Q${cx},${pts[i - 1].y} ${pts[i].x},${pts[i].y}`;
    }
    return d;
  }

  function buildArea(values: number[], color: string) {
    const pts = values.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + chartH - (v / maxVal) * chartH,
    }));
    if (!pts.length) return '';
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const cx = (pts[i - 1].x + pts[i].x) / 2;
      d += ` Q${cx},${pts[i - 1].y} ${pts[i].x},${pts[i].y}`;
    }
    d += ` L${pts[pts.length - 1].x},${padT + chartH} L${pts[0].x},${padT + chartH} Z`;
    return d;
  }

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
      {datasets.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-3">
          {datasets.map((d, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color || colors[i % colors.length] }} />
              <span className="text-[10px]" style={{ color: '#86868b' }}>{d.name}</span>
            </div>
          ))}
        </div>
      )}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ overflow: 'visible' }}>
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
          const y = padT + chartH * (1 - pct);
          return (
            <line key={pct} x1={padL} y1={y} x2={w - padR} y2={y}
              stroke="#f0f0f0" strokeWidth={1} />
          );
        })}
        {/* Areas */}
        {datasets.map((d, i) => {
          if (!d.values.length) return null;
          const color = d.color || colors[i % colors.length];
          return (
            <path key={`area-${i}`} d={buildArea(d.values, color)}
              fill={color} opacity={0.08} />
          );
        })}
        {/* Lines */}
        {datasets.map((d, i) => {
          if (!d.values.length) return null;
          const color = d.color || colors[i % colors.length];
          return (
            <path key={`line-${i}`} d={buildPath(d.values, color)}
              fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
          );
        })}
        {/* Dots */}
        {datasets.slice(0, 1).map((d) =>
          d.values.map((v, i) => {
            const x = padL + i * stepX;
            const y = padT + chartH - (v / maxVal) * chartH;
            return (
              <circle key={`dot-${i}`} cx={x} cy={y} r={3}
                fill="var(--dash-accent)" stroke="#fff" strokeWidth={2} />
            );
          })
        )}
        {/* Labels */}
        {labels.map((l, i) => (
          <text key={i} x={padL + i * stepX} y={h - 2} textAnchor="middle"
            fontSize={10} fill="#86868b">
            {l}
          </text>
        ))}
      </svg>
    </motion.div>
  );
}
