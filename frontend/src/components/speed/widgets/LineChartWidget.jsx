'use client';
import ReactECharts from 'echarts-for-react';

function extractFromRaw(metric, rawData) {
  if (metric === 'revenue' || metric === 'project_revenue') {
    const projects = rawData?.projects || [];
    return {
      labels: projects.length
        ? projects.map((p) => p.name.split(' ').pop())
        : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      values: projects.length
        ? projects.map((p) => Math.round(p.revenue / 100000))
        : [120, 200, 150, 80, 70, 110],
      formatter: '₹{value}L',
    };
  }
  if (metric === 'collections') {
    const d = rawData?.collections_detail || {};
    return {
      labels: ['Collected', 'Pending', 'Overdue'],
      values: [
        d.collected || 80,
        ((d.pending_count || 0) * 500000) / 100000,
        d.overdue_amount ? d.overdue_amount / 100000 : 15,
      ],
      formatter: '₹{value}L',
    };
  }
  const projects = rawData?.projects || [];
  return {
    labels: projects.length ? projects.map((p) => p.name.split(' ').pop()) : ['A', 'B', 'C'],
    values: projects.length ? projects.map((p) => p.risk || 0) : [12, 23, 8],
    formatter: '{value}%',
  };
}

export default function LineChartWidget({ metric, title, rawData, data }) {
  const { labels, values, formatter } = data?.labels
    ? { labels: data.labels, values: data.values, formatter: data.formatter || '{value}' }
    : extractFromRaw(metric || 'revenue', rawData);

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(15, 17, 26, 0.9)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#fff' },
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: '#9ca3af', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
      axisLabel: { color: '#9ca3af', fontSize: 11, formatter },
    },
    grid: { left: 56, right: 16, top: 16, bottom: 24 },
    series: [
      {
        data: values,
        type: 'line',
        smooth: true,
        lineStyle: { color: '#6366f1', width: 3 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(99,102,241,0.45)' },
              { offset: 1, color: 'rgba(99,102,241,0)' },
            ],
          },
        },
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#6366f1', borderColor: '#fff', borderWidth: 2 },
      },
    ],
  };

  return (
    <div className="card-premium h-full">
      <h4 className="section-title mb-4 text-[var(--foreground-secondary)]">{title || 'Trend'}</h4>
      <ReactECharts option={option} style={{ height: '280px', width: '100%' }} />
    </div>
  );
}
