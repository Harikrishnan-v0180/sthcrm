'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Circle, Zap, AlertCircle, ChevronRight, ListTodo } from 'lucide-react';

interface ActionItem {
  title: string;
  context?: string;
  priority?: 'high' | 'medium' | 'low';
}

const priorityConfig = {
  high: {
    icon: AlertCircle,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
  },
  medium: {
    icon: Zap,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
  },
  low: {
    icon: ChevronRight,
    color: 'text-[var(--foreground-muted)]',
    bg: 'bg-white/[0.04]',
    border: 'border-white/[0.06]',
  },
};

const containerAnim = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemAnim = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 140, damping: 20 } },
};

export default function ActionCenter({
  actions = [],
  title = 'Action Center',
}: {
  actions?: ActionItem[];
  title?: string;
}) {
  const [completed, setCompleted] = useState<Set<number>>(new Set());

  if (!actions.length) return null;

  const toggleCompleted = (i: number) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center gap-2">
        <ListTodo size={16} className="text-indigo-400" />
        <h3 className="text-sm font-semibold tracking-wide text-[var(--foreground-primary)]">
          {title}
        </h3>
        <span className="ml-auto text-[11px] text-[var(--foreground-muted)]">
          {completed.size}/{actions.length} done
        </span>
      </div>

      <motion.div
        variants={containerAnim}
        initial="hidden"
        animate="show"
        className="flex flex-col gap-2"
      >
        {actions.map((action, i) => {
          const cfg = priorityConfig[action.priority ?? 'low'];
          const Icon = cfg.icon;
          const isDone = completed.has(i);
          return (
            <motion.div
              key={i}
              variants={itemAnim}
              onClick={() => toggleCompleted(i)}
              className={`${cfg.bg} border ${cfg.border} flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] p-3.5 transition-all duration-200 hover:bg-white/[0.06] ${isDone ? 'opacity-50' : ''}`}
            >
              <button className="mt-0.5 shrink-0">
                {isDone ? (
                  <CheckCircle2 size={18} className="text-emerald-400" />
                ) : (
                  <Circle size={18} className="text-[var(--foreground-muted)]" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-medium ${isDone ? 'text-[var(--foreground-muted)] line-through' : 'text-[var(--foreground-primary)]'}`}
                >
                  {action.title}
                </p>
                {action.context && (
                  <p className="mt-0.5 text-xs text-[var(--foreground-muted)]">{action.context}</p>
                )}
              </div>
              <Icon size={14} className={`${cfg.color} shrink-0`} />
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
