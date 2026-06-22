'use client';
import { motion } from 'framer-motion';
import { Lightbulb, AlertTriangle, AlertOctagon, CheckCircle, ArrowRight } from 'lucide-react';

interface Insight {
  summary: string;
  severity?: 'info' | 'warning' | 'critical';
  recommendation?: string;
}

const severityConfig = {
  info: {
    icon: CheckCircle,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-l-emerald-500',
    label: 'All Clear',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-l-amber-500',
    label: 'Needs Attention',
  },
  critical: {
    icon: AlertOctagon,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-l-red-500',
    label: 'Critical',
  },
};

const containerAnim = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemAnim = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0, transition: { type: 'spring' as const, stiffness: 120, damping: 18 } },
};

export default function AIInsightPanel({
  insights = [],
  title = 'AI Intelligence',
}: {
  insights?: Insight[];
  title?: string;
}) {
  if (!insights.length) return null;

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center gap-2">
        <Lightbulb size={16} className="text-amber-400" />
        <h3 className="section-title text-sm font-semibold tracking-wide text-[var(--foreground-primary)]">
          {title}
        </h3>
        <div className="ml-auto flex gap-1.5">
          {(['info', 'warning', 'critical'] as const).map((severity) => {
            const count = insights.filter((i) => i.severity === severity).length;
            if (!count) return null;
            const cfg = severityConfig[severity];
            return (
              <span
                key={severity}
                className={`rounded-full px-2 py-0.5 text-[11px] ${cfg.bg} ${cfg.color} font-medium`}
              >
                {count} {cfg.label}
              </span>
            );
          })}
        </div>
      </div>

      <motion.div
        variants={containerAnim}
        initial="hidden"
        animate="show"
        className="flex flex-col gap-2.5"
      >
        {insights.map((insight, i) => {
          const cfg = severityConfig[insight.severity ?? 'info'];
          const Icon = cfg.icon;
          return (
            <motion.div
              key={i}
              variants={itemAnim}
              className={`${cfg.bg} border-l-4 ${cfg.border} rounded-[var(--radius-md)] border border-white/[0.04] p-4`}
            >
              <div className="flex items-start gap-3">
                <Icon size={18} className={`${cfg.color} mt-0.5 shrink-0`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-relaxed font-medium text-[var(--foreground-primary)]">
                    {insight.summary}
                  </p>
                  {insight.recommendation && (
                    <div className="mt-2 flex items-start gap-2 text-xs text-[var(--foreground-secondary)]">
                      <ArrowRight size={12} className="mt-0.5 shrink-0 text-indigo-400" />
                      <span>{insight.recommendation}</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
