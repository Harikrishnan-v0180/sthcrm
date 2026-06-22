"use client";
export default function RiskMatrixBoard({ metric, title, rawData }) {
  const projects = rawData?.projects || [];
  const high = projects.filter((p) => (p.risk || 0) > 50).length;
  const med = projects.filter((p) => (p.risk || 0) > 20 && (p.risk || 0) <= 50).length;
  const low = projects.filter((p) => (p.risk || 0) <= 20).length;

  const grid = projects.length
    ? [
        [Math.min(high, 5), Math.min(med, 5), Math.min(low, 5)],
        [Math.max(0, high - 5), Math.max(0, med - 5), Math.max(0, low - 5)],
        [Math.max(0, high - 10), Math.max(0, med - 10), Math.max(0, low - 10)],
      ]
    : [[0, 2, 3], [0, 4, 2], [2, 3, 1]];

  return (
    <div className="card-premium h-full">
      <div className="flex justify-between items-center mb-6">
        <h4 className="section-title text-[var(--foreground-secondary)]">{title || "Risk Overview"}</h4>
        <span className="text-xs text-indigo-400 cursor-pointer hover:underline">View All →</span>
      </div>
      <div className="flex gap-6">
        <div className="flex-1 grid grid-cols-3 gap-1">
          <div className="bg-red-900/30 text-red-400 flex items-center justify-center h-12 rounded font-bold">{grid[0][0]}</div>
          <div className="bg-red-800/40 text-red-300 flex items-center justify-center h-12 rounded font-bold">{grid[0][1]}</div>
          <div className="bg-red-600/50 text-white flex items-center justify-center h-12 rounded font-bold">{grid[0][2]}</div>
          <div className="bg-orange-900/30 text-orange-400 flex items-center justify-center h-12 rounded font-bold">{grid[1][0]}</div>
          <div className="bg-orange-800/40 text-orange-300 flex items-center justify-center h-12 rounded font-bold">{grid[1][1]}</div>
          <div className="bg-orange-600/50 text-white flex items-center justify-center h-12 rounded font-bold">{grid[1][2]}</div>
          <div className="bg-green-900/30 text-green-400 flex items-center justify-center h-12 rounded font-bold">{grid[2][0]}</div>
          <div className="bg-green-800/40 text-green-300 flex items-center justify-center h-12 rounded font-bold">{grid[2][1]}</div>
          <div className="bg-green-600/50 text-white flex items-center justify-center h-12 rounded font-bold">{grid[2][2]}</div>
        </div>
        <div className="w-32 flex flex-col justify-center gap-4 text-sm">
          <div className="flex justify-between items-center"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500"></div><span className="text-[var(--foreground-secondary)]">High</span></div><span className="font-bold text-[var(--foreground-primary)]">{high}</span></div>
          <div className="flex justify-between items-center"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-500"></div><span className="text-[var(--foreground-secondary)]">Medium</span></div><span className="font-bold text-[var(--foreground-primary)]">{med}</span></div>
          <div className="flex justify-between items-center"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500"></div><span className="text-[var(--foreground-secondary)]">Low</span></div><span className="font-bold text-[var(--foreground-primary)]">{low}</span></div>
        </div>
      </div>
    </div>
  );
}
