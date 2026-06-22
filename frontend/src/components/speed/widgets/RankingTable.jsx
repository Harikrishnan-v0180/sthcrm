export default function RankingTable({ metric, title, rawData }) {
  const projects = rawData?.projects || [];
  const items = projects.length ? [...projects].sort((a, b) => (b.revenue || 0) - (a.revenue || 0)).slice(0, 5) : [];
  if (!items.length) return null;
  return (
    <div className="card-premium h-full overflow-hidden">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-6">{title || "Project Rankings"}</h4>
      <table className="w-full text-left text-sm">
        <thead className="text-[var(--foreground-muted)] border-b border-white/10">
          <tr><th className="pb-3 font-medium">#</th><th className="pb-3 font-medium">Project</th><th className="pb-3 font-medium text-right">Revenue</th><th className="pb-3 font-medium text-right">Risk</th></tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {items.map((p, i) => (
            <tr key={p.id || i} className="hover:bg-white/[0.03] transition-colors duration-150">
              <td className="py-3 text-[var(--foreground-muted)] w-8">{i + 1}</td>
              <td className="py-3 font-medium text-[var(--foreground-primary)]">{p.name}</td>
              <td className="py-3 text-right text-green-400">₹{((p.revenue || 0) / 10000000).toFixed(1)} Cr</td>
              <td className="py-3 text-right">
                <span className={`px-2 py-1 rounded text-xs font-semibold ${(p.risk || 0) > 50 ? 'bg-red-500/20 text-red-400' : (p.risk || 0) > 20 ? 'bg-orange-500/20 text-orange-400' : 'bg-green-500/20 text-green-400'}`}>{p.risk || 0}%</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
