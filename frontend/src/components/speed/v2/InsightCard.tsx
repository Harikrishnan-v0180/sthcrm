'use client';
import { motion } from 'framer-motion';
import { Sparkles, AlertTriangle, Info } from 'lucide-react';

const severityConfig = {
  positive: { icon: Sparkles, bg: '#ecfdf5', color: '#059669', label: 'Positive' },
  warning: { icon: AlertTriangle, bg: '#fffbeb', color: '#d97706', label: 'Warning' },
  action: { icon: Info, bg: '#eff6ff', color: '#2563eb', label: 'Action' },
};

export default function InsightCard({
  severity = 'warning',
  summary,
}: {
  severity?: string;
  summary: string;
}) {
  const config = severityConfig[severity as keyof typeof severityConfig] || severityConfig.warning;
  const Icon = config.icon;

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
      }}
      className="rounded-[24px] p-5 transition-all duration-200"
      style={{ backgroundColor: config.bg }}
    >
      <div className="flex items-start gap-3">
        <div
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: config.color, opacity: 0.15 }}
        >
          <Icon size={13} style={{ color: config.color }} />
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-wide uppercase" style={{ color: config.color }}>
            {config.label}
          </p>
          <p className="mt-1 text-sm leading-relaxed" style={{ color: '#1d1d1f' }}>
            {summary}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
