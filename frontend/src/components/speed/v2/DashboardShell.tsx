'use client';
import { motion } from 'framer-motion';

const containerAnim = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const sectionAnim = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as [number,number,number,number] } },
};

export default function DashboardShell({
  title,
  subtitle,
  accent,
  sections,
  children,
}: {
  title: string;
  subtitle: string;
  accent: string;
  sections: { label: string; layout: string }[];
  children: React.ReactNode;
}) {
  return (
    <div
      className="w-full"
      style={{ '--dash-accent': accent, '--dash-accent-alpha': `${accent}10` } as React.CSSProperties}
    >
      <motion.div
        variants={containerAnim}
        initial="hidden"
        animate="show"
        className="mx-auto max-w-[1280px] space-y-7"
      >
        <motion.div variants={sectionAnim} className="space-y-1">
          <h1 className="text-[28px] font-bold tracking-tight text-[#1d1d1f]">
            {title}
          </h1>
          <p className="text-sm text-[#86868b]">{subtitle}</p>
        </motion.div>

        {children}
      </motion.div>
    </div>
  );
}

export function SectionLabel({ label, layout }: { label: string; layout: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5 px-1">
      <div className="h-4 w-1 rounded-full" style={{ backgroundColor: 'var(--dash-accent)' }} />
      <h3 className="text-sm font-medium tracking-tight" style={{ color: '#1d1d1f' }}>{label}</h3>
    </div>
  );
}

export { containerAnim, sectionAnim };
