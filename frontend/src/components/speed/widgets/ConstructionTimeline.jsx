export default function ConstructionTimeline({ metric, title, rawData }) {
  const rows = rawData?.construction || [];
  if (!rows.length) return null;

  // Deduplicate phases per project
  const seen = new Set();
  const phases = [];
  for (const r of rows) {
    const key = `${r.project_name}|${r.phase}`;
    if (seen.has(key)) continue;
    seen.add(key);
    phases.push(r);
  }

  // Group by project
  const byProject = {};
  for (const p of phases) {
    if (!byProject[p.project_name]) byProject[p.project_name] = [];
    byProject[p.project_name].push(p);
  }

  const projects = Object.entries(byProject);
  const sorted = projects.sort((a, b) => {
    const avgA = a[1].reduce((s, p) => s + (p.progress_percent || 0), 0) / a[1].length;
    const avgB = b[1].reduce((s, p) => s + (p.progress_percent || 0), 0) / b[1].length;
    return avgB - avgA;
  });

  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Construction Timeline"}</h4>
      <div className="flex flex-col gap-4 max-h-[500px] overflow-y-auto custom-scrollbar">
        {sorted.map(([proj, phaseList]) => {
          const totalPct = Math.round(phaseList.reduce((s, p) => s + (p.progress_percent || 0), 0) / phaseList.length);
          const overdue = phaseList.filter(p => {
            if (!p.expected_end || !p.actual_end) return false;
            return new Date(p.actual_end) > new Date(p.expected_end);
          }).length;
          return (
            <div key={proj} className="bg-white/[0.03] rounded-[var(--radius-md)] p-3.5 border border-white/[0.04]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-[var(--foreground-primary)] truncate mr-2">{proj}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {overdue > 0 && <span className="text-[10px] text-red-400">{overdue} overdue</span>}
                  <span className={`text-xs font-bold ${totalPct >= 80 ? 'text-green-400' : totalPct >= 40 ? 'text-indigo-400' : 'text-orange-400'}`}>{totalPct}%</span>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] mb-2.5 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500" style={{width: `${totalPct}%`}} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {phaseList.map((ph, j) => {
                  const pct = ph.progress_percent || 0;
                  const isOverdue = ph.expected_end && ph.actual_end && new Date(ph.actual_end) > new Date(ph.expected_end);
                  return (
                    <div key={j} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.04]">
                      <div className={`w-1.5 h-1.5 rounded-full ${pct >= 100 ? 'bg-green-500' : isOverdue ? 'bg-red-500' : pct > 0 ? 'bg-indigo-500' : 'bg-white/20'}`} />
                      <span className="text-[10px] text-[var(--foreground-muted)] truncate max-w-[100px]">{ph.phase}</span>
                      <span className="text-[10px] font-medium text-[var(--foreground-secondary)]">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}