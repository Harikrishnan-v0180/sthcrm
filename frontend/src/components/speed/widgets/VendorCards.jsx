export default function VendorCards({ metric, title, rawData }) {
  const vendors = rawData?.vendor_intelligence || [];
  if (!vendors.length) return null;
  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Vendor Intelligence"}</h4>
      <div className="flex flex-col gap-3">
        {vendors.map((v, i) => {
          const critical = v.critical_items || 0;
          const risk = v.risk_items || 0;
          const total = v.total_items || 0;
          const clean = total - critical - risk;
          const grade = v.issue_rate < 10 ? "A" : v.issue_rate < 25 ? "B" : v.issue_rate < 40 ? "C" : "D";
          const gradeColor = grade === "A" ? "text-green-400" : grade === "B" ? "text-indigo-400" : grade === "C" ? "text-orange-400" : "text-red-400";
          return (
            <div key={i} className="flex flex-col gap-2 bg-white/[0.03] p-3.5 rounded-[var(--radius-md)] border border-white/[0.04] glass-hover">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2.5">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${gradeColor}`}>
                    {grade}
                  </div>
                  <div>
                    <span className="text-sm text-[var(--foreground-primary)] font-medium">{v.vendor}</span>
                    <span className="text-[var(--foreground-muted)] text-xs ml-2">₹{((v.total_cost||0)/10000000).toFixed(1)}Cr</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500" />
                  <span className="w-2 h-2 rounded-full bg-orange-500" />
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                </div>
              </div>
              <div className="flex gap-4 text-xs">
                <span className="text-green-400">{clean} ok</span>
                {risk > 0 && <span className="text-orange-400">{risk} at-risk</span>}
                {critical > 0 && <span className="text-red-400">{critical} critical</span>}
                <span className="text-[var(--foreground-muted)]">{total} total</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden flex">
                {clean > 0 && <div className="bg-green-500 h-full" style={{width: `${(clean/total)*100}%`}} />}
                {risk > 0 && <div className="bg-orange-500 h-full" style={{width: `${(risk/total)*100}%`}} />}
                {critical > 0 && <div className="bg-red-500 h-full" style={{width: `${(critical/total)*100}%`}} />}
              </div>
              {v.materials && (
                <p className="text-[var(--foreground-muted)] text-[10px] truncate">{v.materials}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}