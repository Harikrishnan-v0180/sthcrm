'use client';
import ReactECharts from 'echarts-for-react';

const COLORS = ['#312e81', '#4338ca', '#4f46e5', '#6366f1', '#818cf8', '#a5b4fc'];

export default function FunnelChartWidget({ metric, title, rawData, data }) {
  let chartData;

  if (Array.isArray(data) && data.length) {
    // Direct data from AI plan spec: [{name, value}]
    const maxVal = Math.max(...data.map((d) => d.value), 1);
    chartData = data.map((item, i) => ({
      value: Math.round((item.value / maxVal) * 100),
      name: item.name,
      itemStyle: { color: COLORS[i % COLORS.length] },
    }));
  } else {
    const leadFunnel = rawData?.lead_funnel;
    const items =
      leadFunnel && leadFunnel.length
        ? leadFunnel
        : [
            { status: 'new', count: 100 },
            { status: 'contacted', count: 80 },
            { status: 'site-visit', count: 60 },
            { status: 'negotiation', count: 40 },
            { status: 'converted', count: 20 },
          ];
    const maxVal = Math.max(...items.map((i) => i.count), 1);
    chartData = items.map((item, i) => ({
      value: Math.round((item.count / maxVal) * 100),
      name: item.status.replace(/-/g, ' '),
      itemStyle: { color: COLORS[i % COLORS.length] },
    }));
  }

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      formatter: '{b} : {c}%',
      backgroundColor: 'rgba(15, 17, 26, 0.9)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#fff' },
    },
    series: [
      {
        type: 'funnel',
        left: '8%',
        top: 16,
        bottom: 16,
        width: '84%',
        min: 0,
        max: 100,
        minSize: '0%',
        maxSize: '100%',
        sort: 'descending',
        gap: 3,
        label: { show: true, position: 'inside', color: '#fff', fontSize: 12, fontWeight: '500' },
        itemStyle: { borderColor: 'transparent', borderWidth: 1 },
        data: chartData,
      },
    ],
  };

  return (
    <div className="card-premium h-full">
      <h4 className="section-title mb-4 text-[var(--foreground-secondary)]">
        {title || 'Sales Funnel'}
      </h4>
      <ReactECharts option={option} style={{ height: '280px', width: '100%' }} />
    </div>
  );
}
