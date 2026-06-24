'use client';
import DashboardShell, { SectionLabel, containerAnim, sectionAnim } from './DashboardShell';
import StatCard from './StatCard';
import BarChartWidget from './BarChartWidget';
import LineChartWidget from './LineChartWidget';
import DonutChartWidget from './DonutChartWidget';
import FunnelChartWidget from './FunnelChartWidget';
import DataTable from './DataTable';
import InsightCard from './InsightCard';
import { motion } from 'framer-motion';

const V2_WIDGET_REGISTRY: Record<string, React.ComponentType<any>> = {
  stat: StatCard,
  bar: BarChartWidget,
  line: LineChartWidget,
  donut: DonutChartWidget,
  funnel: FunnelChartWidget,
  table: DataTable,
  leaderboard: DataTable,
  insight: InsightCard,
};

const WIDE_WIDGETS = new Set(['bar', 'line', 'funnel', 'table', 'leaderboard']);
const FULL_WIDGETS = new Set(['table', 'leaderboard']);

export default function DashboardRendererV2({ plan }: { plan: any }) {
  if (!plan?.sections)
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-[#86868b]">
        No dashboard data available. Try asking a different question.
      </div>
    );

  const { sections = [], title = 'Dashboard', subtitle = '', accent = '#0071e3' } = plan;

  return (
    <DashboardShell title={title} subtitle={subtitle} accent={accent} sections={sections}>
      {sections.map((section: any, sIdx: number) => (
        <motion.div key={sIdx} variants={sectionAnim} className="space-y-0">
          <SectionLabel label={section.label} layout={section.layout} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {section.widgets.map((widget: any, wIdx: number) => {
              const Comp = V2_WIDGET_REGISTRY[widget.type];
              if (!Comp) return null;

              const isFullWidth = FULL_WIDGETS.has(widget.type);
              const isWide = WIDE_WIDGETS.has(widget.type);

              return (
                <div key={wIdx}
                  className={
                    isFullWidth ? 'lg:col-span-12' :
                    isWide ? 'lg:col-span-8' :
                    section.layout === 'kpi-row' ? 'lg:col-span-3' :
                    'lg:col-span-4'
                  }
                >
                  <Comp {...widget} accent={accent} />
                </div>
              );
            })}
          </div>
        </motion.div>
      ))}
    </DashboardShell>
  );
}
