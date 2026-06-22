'use client';
import ReactECharts from 'echarts-for-react';

const BAR_COLORS = ['#6366f1', '#8b5cf6', '#4f46e5', '#4338ca', '#06b6d4', '#10b981'];

function extractFromRaw(metric, rawData) {
  if (metric === 'revenue' || metric === 'project_revenue') {
    const projects = rawData?.projects || [];
    return {
      labels: projects.length
        ? projects.map((p) => p.name.split(' ').pop())
        : ['Project A', 'Project B', 'Project C'],
      values: projects.length
        ? projects.map((p) => Math.round(p.revenue / 100000))
        : [120, 200, 150],
      formatter: '₹{value}L',
    };
  }
  if (metric === 'risk') {
    const projects = rawData?.projects || [];
    return {
      labels: projects.length ? projects.map((p) => p.name.split(' ').pop()) : ['A', 'B', 'C'],
      values: projects.length ? projects.map((p) => p.risk || 0) : [15, 68, 8],
      formatter: '{value}%',
    };
  }
  const leaderboard = rawData?.leaderboard || [];
  if (leaderboard.length) {
    return {
      labels: leaderboard.map((p) => p.name.split(' ')[0]),
      values: leaderboard.map((p) => Math.round(p.pct || 0)),
      formatter: '{value}%',
    };
  }
  const projects = rawData?.projects || [];
  return {
    labels: projects.length ? projects.map((p) => p.name.split(' ').pop()) : ['A', 'B', 'C'],
    values: projects.length ? projects.map((p) => Math.round(p.revenue / 100000)) : [120, 200, 150],
    formatter: '₹{value}L',
  };
}

export default function BarChartWidget({ metric, title, rawData, data }) {
  // data prop (from AI plan spec) takes precedence over rawData/metric extraction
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
      axisLine: { lineStyle: { color: '#ffffff1a' } },
      axisLabel: { color: '#9ca3af', fontSize: 11, rotate: labels.length > 6 ? 30 : 0 },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: '#ffffff0d' } },
      axisLabel: { color: '#9ca3af', fontSize: 11, formatter },
    },
    grid: { left: 52, right: 16, top: 16, bottom: labels.length > 6 ? 48 : 32 },
    series: [
      {
        data: values.map((v, i) => ({
          value: v,
          itemStyle: { color: BAR_COLORS[i % BAR_COLORS.length], borderRadius: [4, 4, 0, 0] },
        })),
        type: 'bar',
        barMaxWidth: 40,
      },
    ],
  };

  return (
    <div className="card-premium h-full">
      <h4 className="section-title mb-4 text-[var(--foreground-secondary)]">
        {title || 'Comparison'}
      </h4>
      <ReactECharts option={option} style={{ height: '280px', width: '100%' }} />
    </div>
  );
}
