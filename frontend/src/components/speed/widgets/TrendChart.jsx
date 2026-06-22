"use client";
import ReactECharts from "echarts-for-react";

export default function TrendChart({ title, rawData }) {
  const projects = rawData?.projects || [];
  const labels = projects.length
    ? projects.map((p) => p.name.split(" ").pop())
    : ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const values = projects.length
    ? projects.map((p) => Math.round(p.revenue / 100000))
    : [92, 45, 152, 78];

  const option = {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      backgroundColor: "rgba(15,17,26,0.8)",
      borderColor: "rgba(255,255,255,0.1)",
      textStyle: { color: "#fff" },
    },
    xAxis: {
      type: "category",
      data: labels,
      axisLabel: { color: "#9ca3af" },
      axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#9ca3af", formatter: "₹{value}L" },
      splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
    },
    series: [
      {
        data: values,
        type: "line",
        smooth: true,
        lineStyle: { color: "#6366f1", width: 3 },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(99,102,241,0.5)" },
              { offset: 1, color: "rgba(99,102,241,0)" },
            ],
          },
        },
        symbol: "none",
      },
    ],
  };

  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">
        {title || "Revenue Trend"}
      </h4>
      <ReactECharts
        option={option}
        style={{ height: "300px", width: "100%" }}
      />
    </div>
  );
}
