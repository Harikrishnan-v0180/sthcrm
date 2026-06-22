export default function ProcurementTable({ metric, title, rawData }) {
  const alerts = rawData?.alerts || [];
  const items = alerts.length
    ? alerts.map((a) => ({
        name: a.material,
        req: `${a.quantity || "—"} ${a.unit || ""}`,
        rec: `${Math.round((a.quantity || 0) * 0.6)} ${a.unit || ""}`,
        status: a.status === "critical" ? "Critical" : a.status === "at-risk" ? "At Risk" : "On Track",
        vendor: a.vendor,
      }))
    : [
        { name: "Steel Rebar (TMT)", req: "120 MT", rec: "80 MT", status: "On Order", vendor: "" },
        { name: "OPC Cement 53 Grade", req: "500 Bags", rec: "300 Bags", status: "At Risk", vendor: "" },
        { name: "Bricks (Red)", req: "1,20,000", rec: "80,000", status: "On Track", vendor: "" },
      ];

  const statusColor = (s) => {
    if (s === "On Track") return "bg-green-500/20 text-green-400";
    if (s === "At Risk") return "bg-orange-500/20 text-orange-400";
    if (s === "Critical") return "bg-red-500/20 text-red-400";
    return "bg-gray-500/20 text-gray-400";
  };

  return (
    <div className="card-premium h-full col-span-2 overflow-hidden">
      <div className="flex justify-between items-center mb-6">
        <h4 className="section-title text-[var(--foreground-secondary)]">{title || "Procurement Alerts"}</h4>
        <span className="text-xs text-indigo-400 cursor-pointer hover:underline">View All →</span>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-[var(--foreground-muted)] border-b border-white/10">
          <tr><th className="pb-3 font-medium">Material</th><th className="pb-3 font-medium text-right">Vendor</th><th className="pb-3 font-medium text-right">Qty</th><th className="pb-3 font-medium text-right">Status</th></tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {items.slice(0, 10).map((item, i) => (
            <tr key={i} className="hover:bg-white/[0.03] transition-colors duration-150">
              <td className="py-4 font-medium text-[var(--foreground-primary)]">{item.name}</td>
              <td className="py-4 text-right text-[var(--foreground-secondary)]">{item.vendor || "—"}</td>
              <td className="py-4 text-right text-[var(--foreground-secondary)]">{item.req}</td>
              <td className="py-4 flex justify-end">
                <span className={`px-2 py-1 rounded-md text-xs font-semibold ${statusColor(item.status)}`}>{item.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
