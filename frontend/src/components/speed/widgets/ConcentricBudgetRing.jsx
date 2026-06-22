"use client";
import ReactECharts from "echarts-for-react";

export default function ConcentricBudgetRing({ title, rawData }) {
  const revenue = rawData?.revenue || 36700000;
  const budget = Math.round(revenue * 1.15);
  const utilized = Math.round((revenue / budget) * 100);
  const remaining = 100 - utilized;

  const option = {
    backgroundColor: "transparent",
    series: [
      {
        type: "pie",
        radius: ["70%", "85%"],
        avoidLabelOverlap: false,
        label: { show: false },
        itemStyle: { borderWidth: 0 },
        data: [
          {
            value: utilized,
            name: "Utilized",
            itemStyle: { color: "#10b981", borderRadius: 8 },
          },
          {
            value: remaining,
            name: "Remaining",
            itemStyle: { color: "rgba(255,255,255,0.05)" },
          },
        ],
      },
    ],
    graphic: [
      {
        type: "text",
        left: "center",
        top: "center",
        style: {
          text: `${utilized}%\nUtilized`,
          fill: "#ffffff",
          fontSize: 16,
          fontWeight: "bold",
          textAlign: "center",
          lineHeight: 24,
        },
      },
    ],
  };

  return (
    <div className="card-premium h-full flex flex-col">
      <div className="flex justify-between items-center mb-4">
        <h4 className="section-title text-[var(--foreground-secondary)]">
          {title || "Budget Health"}
        </h4>
        <span className="text-xs text-indigo-400 cursor-pointer hover:underline">
          View Report →
        </span>
      </div>
      <ReactECharts
        option={option}
        style={{ height: "200px", width: "100%" }}
      />
      <div className="flex justify-between mt-4 text-sm">
        <div className="flex flex-col">
          <span className="text-[var(--foreground-muted)]">Total Budget</span>
          <span className="text-[var(--foreground-primary)] font-semibold">
            ₹{(budget / 10000000).toFixed(2)} Cr
          </span>
        </div>
        <div className="flex flex-col text-right">
          <span className="text-[var(--foreground-muted)]">Remaining</span>
          <span className="text-green-400 font-semibold">
            ₹{((budget - revenue) / 10000000).toFixed(2)} Cr
          </span>
        </div>
      </div>
    </div>
  );
}
