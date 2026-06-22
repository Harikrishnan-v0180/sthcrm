export default function CashFlowForecast({ metric, title, rawData }) {
  const forecast = rawData?.cash_flow_forecast;
  if (!forecast) return null;
  const monthly = forecast.monthly || [];
  const pendingRecovery = forecast.pending_recovery || 0;
  const totalCollected = forecast.total_collected || 0;

  // Compute average monthly collection from last 3 months
  const recent3 = monthly.slice(0, 3);
  const avgMonthly = recent3.length
    ? Math.round(recent3.reduce((s, m) => s + (m.collected || 0), 0) / recent3.length)
    : 0;

  // 30/60/90 day projections
  const proj30 = avgMonthly;
  const proj60 = avgMonthly * 2;
  const proj90 = avgMonthly * 3 + Math.round(pendingRecovery * 0.3);

  const maxVal = Math.max(proj90, avgMonthly * 2, totalCollected / 10000000 * 0.1);

  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Cash Flow Forecast"}</h4>

      {/* Monthly trend sparkline */}
      {monthly.length > 0 && (
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-[var(--foreground-muted)]">Monthly Collections</span>
            <span className="text-xs text-green-400">₹{(avgMonthly / 10000000).toFixed(1)}Cr avg</span>
          </div>
          <div className="flex items-end gap-1 h-16">
            {[...monthly].reverse().map((m, i) => {
              const h = maxVal ? ((m.collected || 0) / maxVal) * 100 : 0;
              const date = new Date(m.month + 'T00:00:00');
              const label = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full bg-gradient-to-t from-indigo-500 to-purple-500 rounded-sm transition-all duration-300" style={{ height: `${Math.max(h, 4)}%` }} />
                  <span className="text-[9px] text-[var(--foreground-muted)]">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Projection cards */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { label: "30 Day", val: proj30, color: "from-emerald-500 to-green-500" },
          { label: "60 Day", val: proj60, color: "from-indigo-500 to-purple-500" },
          { label: "90 Day", val: proj90, color: "from-amber-500 to-orange-500" },
        ].map((p, i) => (
          <div key={i} className="bg-white/[0.03] rounded-[var(--radius-sm)] p-2.5 border border-white/[0.04] text-center">
            <span className="text-[10px] text-[var(--foreground-muted)]">{p.label}</span>
            <div className={`text-sm font-bold mt-0.5 bg-gradient-to-r ${p.color} bg-clip-text text-transparent`}>
              ₹{(p.val / 10000000).toFixed(1)}Cr
            </div>
          </div>
        ))}
      </div>

      {/* Recovery indicator */}
      {pendingRecovery > 0 && (
        <div className="flex items-center justify-between bg-white/[0.03] rounded-[var(--radius-sm)] p-2.5 border border-white/[0.04]">
          <div>
            <span className="text-xs text-[var(--foreground-muted)]">Pending Recovery</span>
            <div className="text-sm font-bold text-orange-400">₹{(pendingRecovery / 10000000).toFixed(1)}Cr</div>
          </div>
          <div className="text-right">
            <span className="text-xs text-[var(--foreground-muted)]">Total Collected</span>
            <div className="text-sm font-bold text-green-400">₹{(totalCollected / 10000000).toFixed(1)}Cr</div>
          </div>
        </div>
      )}
    </div>
  );
}