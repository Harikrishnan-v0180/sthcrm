"use client";
import ReactECharts from 'echarts-for-react';

export default function HeatMapWidget({ metric, title, rawData }) {
  const projects = rawData?.projects || [];
  const labels = projects.length ? projects.map((p) => p.name.split(" ").pop()) : ["Saturday", "Friday", "Thursday"];
  const indicators = ["Risk", "Revenue", "Units"];

  const data = projects.length
    ? projects.flatMap((p, i) => [
        [0, i, Math.min(Math.round((p.risk || 0) / 10), 10)],
        [1, i, Math.min(Math.round((p.revenue || 0) / 10000000), 10)],
        [2, i, Math.min(Math.round(((p.units ?? i) % 10) * 1), 10)],
      ])
    : [[0, 0, 5], [0, 1, 1], [0, 2, 0], [1, 0, 8], [1, 1, 3], [1, 2, 0]];

  const option = {
    backgroundColor: 'transparent',
    tooltip: { position: 'top', backgroundColor: 'rgba(15, 17, 26, 0.8)', textStyle: { color: '#fff' } },
    xAxis: { type: 'category', data: indicators, splitArea: { show: true }, axisLabel: { color: '#9ca3af' } },
    yAxis: { type: 'category', data: labels, splitArea: { show: true }, axisLabel: { color: '#9ca3af' } },
    visualMap: { min: 0, max: 10, calculable: true, orient: 'horizontal', left: 'center', bottom: '0%', textStyle: { color: '#fff' }, inRange: { color: ['#312e81', '#6366f1', '#a5b4fc'] } },
    series: [{ type: 'heatmap', data, label: { show: true, color: '#fff' }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' } } }]
  };
  return (
    <div className="card-premium h-full">
      <h4 className="section-title text-[var(--foreground-secondary)] mb-4">{title || "Project Health Matrix"}</h4>
      <ReactECharts option={option} style={{ height: '300px', width: '100%' }} />
    </div>
  );
}
