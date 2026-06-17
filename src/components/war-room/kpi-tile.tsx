import type { LucideIcon } from 'lucide-react';

interface KpiTileProps {
  label: string;
  value: number;
  icon: LucideIcon;
  color: string;
}

export function KpiTile({ label, value, icon: Icon, color }: KpiTileProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 px-6 py-8">
      <Icon className={`size-8 ${color}`} />
      <span className="text-5xl font-bold tabular-nums text-white">{value}</span>
      <span className="text-sm font-medium text-neutral-400">{label}</span>
    </div>
  );
}
