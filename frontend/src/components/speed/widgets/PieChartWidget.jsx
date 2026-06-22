"use client";
import ReactECharts from 'echarts-for-react';

const COLORS = ["#6366f1", "#4f46e5", "#4338ca", "#3730a3", "#312e81", "#818cf8"];

export default function PieChartWidget({ metric, title, rawData }) {
  let data;
  if (metric === "lead_source" && rawData?.lead_funnel) {
    data = rawData.lead_funnel.map((item, i) => ({
      value: item.count, name: item.status.replace("-", " "),
      itemStyle: { color: COLORS[i % COLORS.length] }
    }));
  } else if (metric === "collections" && rawData?.collections_detail) {
    const d = rawData.collections_detail;
    data = [
      { value: d.collected || 1, name: "Collected", itemStyle: { color: "#10b981" } },
      { value: d.pending_count || 0, name: "Pending", itemStyle: { color: "#f59e0b" } },
      { value: d.overdue_count || 0, name: "Overdue", itemStyle: { color: "#ef4444" } },
    ];
  } else {
    const projects = rawData?.projects || [];
    data = projects.length
      ? projects.map((p, i) => ({
          value: Math.round(p.revenue / 100000),
          name: p.name.split(" ").pop(),
          itemStyle: { color: COLORS[i % COLORS.length] }
        }))
      : [
          { value: 1048, name: "Search", itemStyle: { color: "#6366f1" } },
          { value: 735, name: "Direct", itemStyle: { color: "#4f46e5" } },
          { value: 580, name: "Email", itemStyle: { color: "#4338ca" } },
        ];
  }

  const option = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', backgroundColor: 'rgba(15, 17, 26, 0.8)', textStyle: { color: '#fff' } },
    series: [{ type: 'pie', radius: '70%', data, label: { color: '#fff' } }]
  };
  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Distribution"}</h4>
      <ReactECharts option={option} style={{ height: '300px', width: '100%' }} />
    </div>
  );
}
