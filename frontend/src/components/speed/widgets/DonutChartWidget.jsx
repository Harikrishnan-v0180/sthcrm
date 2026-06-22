'use client';
import ReactECharts from 'echarts-for-react';

const PALETTE = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444'];

function extractFromRaw(metric, rawData) {
  if (metric === 'collections' && rawData?.collections_detail) {
    const d = rawData.collections_detail;
    return [
      { value: d.collected || 1, name: 'Collected', itemStyle: { color: '#10b981' } },
      {
        value: d.overdue_amount || (d.overdue_count || 0) * 500000,
        name: 'Overdue',
        itemStyle: { color: '#ef4444' },
      },
      { value: (d.pending_count || 0) * 500000, name: 'Pending', itemStyle: { color: '#f59e0b' } },
    ];
  }
  if (metric === 'status' && rawData?.projects) {
    const counts = { active: 0, 'on-hold': 0, planning: 0, completed: 0 };
    rawData.projects.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([k, v], i) => ({ value: v, name: k, itemStyle: { color: PALETTE[i] } }));
  }
  return [
    { value: 60, name: 'Active', itemStyle: { color: '#10b981' } },
    { value: 25, name: 'At Risk', itemStyle: { color: '#f59e0b' } },
    { value: 15, name: 'Critical', itemStyle: { color: '#ef4444' } },
  ];
}

export default function DonutChartWidget({ metric, title, rawData, data }) {
  // data prop (from AI plan spec) = array of {name, value, color?}
  const chartData = Array.isArray(data)
    ? data.map((d, i) => ({
        value: d.value,
        name: d.name,
        itemStyle: { color: d.color || PALETTE[i % PALETTE.length] },
      }))
    : extractFromRaw(metric, rawData);

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(15, 17, 26, 0.9)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#fff' },
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: 8,
      top: 'center',
      textStyle: { color: '#9ca3af', fontSize: 11 },
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
    },
    series: [
      {
        type: 'pie',
        radius: ['38%', '65%'],
        center: ['40%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 8, borderColor: '#0b0c10', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold', color: '#fff' } },
        data: chartData,
      },
    ],
  };

  return (
    <div className="card-premium h-full">
      <h4 className="section-title mb-4 text-[var(--foreground-secondary)]">
        {title || 'Breakdown'}
      </h4>
      <ReactECharts option={option} style={{ height: '280px', width: '100%' }} />
    </div>
  );
}
