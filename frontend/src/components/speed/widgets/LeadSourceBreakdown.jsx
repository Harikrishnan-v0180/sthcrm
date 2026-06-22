export default function LeadSourceBreakdown({ metric, title, rawData }) {
  const sources = rawData?.lead_sources || [];
  if (!sources.length) return null;
  const maxCount = Math.max(...sources.map(s => s.count || 0));
  const platformIcons = {
    facebook: "FB", google: "G", youtube: "YT", walkin: "W",
    referral: "R", hoarding: "H", "property-portal": "PP",
  };
  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Lead Source Breakdown"}</h4>
      <div className="flex flex-col gap-2.5">
        {sources.map((s, i) => {
          const pct = maxCount ? (s.count / maxCount) * 100 : 0;
          const label = platformIcons[s.source] || s.source.slice(0, 2).toUpperCase();
          return (
            <div key={i} className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-md bg-white/[0.05] flex items-center justify-center text-[10px] font-bold text-indigo-400 border border-white/[0.06] shrink-0">
                {label}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-[var(--foreground-primary)] capitalize truncate">{s.source}</span>
                  <span className="text-xs text-[var(--foreground-muted)] shrink-0 ml-2">{s.count} leads</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden relative">
                  <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" style={{width: `${pct}%`}} />
                </div>
              </div>
              <div className="flex flex-col items-end shrink-0 w-16">
                <span className="text-xs font-semibold text-green-400">{s.conversion_rate || 0}%</span>
                <span className="text-[10px] text-[var(--foreground-muted)]">{s.conversions || 0} conv</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}