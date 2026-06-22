'use client';

import { useRouter } from 'next/navigation';

const BADGE_COLORS = {
  negotiation: 'bg-amber-500/20 text-amber-400',
  booked: 'bg-emerald-500/20 text-emerald-400',
  registered: 'bg-blue-500/20 text-blue-400',
  hot: 'bg-red-500/20 text-red-400',
  warm: 'bg-orange-500/20 text-orange-400',
  cold: 'bg-slate-500/20 text-slate-400',
  active: 'bg-emerald-500/20 text-emerald-400',
  delayed: 'bg-red-500/20 text-red-400',
  completed: 'bg-blue-500/20 text-blue-400',
  pending: 'bg-amber-500/20 text-amber-400',
  overdue: 'bg-red-500/20 text-red-400',
  paid: 'bg-emerald-500/20 text-emerald-400',
  sent: 'bg-blue-500/20 text-blue-400',
};

function BadgeCell({ value }) {
  const key = String(value).toLowerCase();
  const cls = BADGE_COLORS[key] || 'bg-white/10 text-white/60';
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
      {value}
    </span>
  );
}

export default function ProjectTable({ title, rawData, data, nav_path }) {
  const router = useRouter();

  function handleRowClick(row) {
    const id = row.id || row.lead_id;
    if (id && nav_path) router.push(`${nav_path}/${id}`);
    else if (nav_path) router.push(nav_path);
  }

  // Direct data from AI plan spec: {columns: [{key, label}], rows: [...]}
  if (data?.columns && data?.rows) {
    const rowsClickable = data.rows.some((r) => r.id || r.lead_id);
    return (
      <div className="card-premium h-full overflow-hidden">
        <h4 className="section-title mb-5 text-[var(--foreground-secondary)]">
          {title || 'Details'}
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-[var(--foreground-muted)]">
              <tr>
                {data.columns.map((col, i) => (
                  <th key={i} className="pr-4 pb-3 font-medium last:pr-0">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {data.rows.map((row, ri) => (
                <tr
                  key={ri}
                  className={`group transition-colors duration-150 hover:bg-white/[0.03] ${rowsClickable ? 'cursor-pointer' : ''}`}
                  onClick={() => rowsClickable && handleRowClick(row)}
                >
                  {data.columns.map((col, ci) => {
                    const val = row[col.key];
                    const isBadge =
                      col.key === 'status' || col.key === 'stage' || col.key === 'priority';
                    return (
                      <td
                        key={ci}
                        className={`py-3.5 pr-4 last:pr-0 ${
                          ci === 0
                            ? 'font-medium text-[var(--foreground-primary)]'
                            : 'text-[var(--foreground-secondary)]'
                        }`}
                      >
                        {isBadge ? <BadgeCell value={val} /> : (val ?? '—')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Fallback: render project list from rawData
  const projects = rawData?.projects;
  const items = projects?.length
    ? projects
    : [
        { name: 'STH Heights', status: 'active', revenue: 9200000, risk: 15 },
        { name: 'STH Green Valley', status: 'active', revenue: 4500000, risk: 28 },
      ];

  return (
    <div className="card-premium h-full overflow-hidden">
      <h4 className="section-title mb-5 text-[var(--foreground-secondary)]">
        {title || 'Projects'}
      </h4>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-white/10 text-[var(--foreground-muted)]">
          <tr>
            <th className="pb-3 font-medium">Project</th>
            <th className="pb-3 text-right font-medium">Revenue</th>
            <th className="pb-3 text-right font-medium">Risk</th>
            <th className="pb-3 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {items.map((item, i) => {
            const isRisky = (item.risk || 0) > 50;
            const statusLabel =
              item.status === 'active'
                ? 'On Track'
                : item.status === 'on-hold'
                  ? 'On Hold'
                  : item.status === 'planning'
                    ? 'Planning'
                    : 'Completed';
            return (
              <tr key={i} className="transition-colors duration-150 hover:bg-white/[0.03]">
                <td className="py-4 font-medium text-[var(--foreground-primary)]">{item.name}</td>
                <td className="py-4 text-right text-[var(--foreground-secondary)]">
                  ₹{((item.revenue || 0) / 10000000).toFixed(1)} Cr
                </td>
                <td className="py-4 text-right">
                  <span className={isRisky ? 'text-red-400' : 'text-emerald-400'}>
                    {item.risk || 0}%
                  </span>
                </td>
                <td className="py-4 text-right">
                  <BadgeCell value={statusLabel} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
