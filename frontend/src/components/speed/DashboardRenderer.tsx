'use client';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import KpiCard from './widgets/KpiCard';
import LineChartWidget from './widgets/LineChartWidget';
import BarChartWidget from './widgets/BarChartWidget';
import PieChartWidget from './widgets/PieChartWidget';
import DonutChartWidget from './widgets/DonutChartWidget';
import FunnelChartWidget from './widgets/FunnelChartWidget';
import HeatMapWidget from './widgets/HeatMapWidget';
import Leaderboard from './widgets/Leaderboard';
import ProjectTable from './widgets/ProjectTable';
import RiskMatrixBoard from './widgets/RiskMatrixBoard';
import InsightCard from './widgets/InsightCard';
import ConcentricBudgetRing from './widgets/ConcentricBudgetRing';
import TrendChart from './widgets/TrendChart';
import VendorCards from './widgets/VendorCards';
import LeadSourceBreakdown from './widgets/LeadSourceBreakdown';
import ConstructionTimeline from './widgets/ConstructionTimeline';
import CashFlowForecast from './widgets/CashFlowForecast';
import AIInsightPanel from './AIInsightPanel';
import ActionCenter from './ActionCenter';
import DashboardRendererV2 from './v2/DashboardRendererV2';

/* eslint-disable @typescript-eslint/no-explicit-any */
const WIDGET_REGISTRY: Record<string, React.ComponentType<any>> = {
  kpi_grid: KpiCard,
  kpi: KpiCard,
  line_chart: LineChartWidget,
  bar_chart: BarChartWidget,
  pie_chart: PieChartWidget,
  donut_chart: DonutChartWidget,
  funnel: FunnelChartWidget,
  heatmap: HeatMapWidget,
  leaderboard: Leaderboard,
  table: ProjectTable,
  risk_matrix: RiskMatrixBoard,
  insight_card: InsightCard,
  insight: InsightCard,
  budget_ring: ConcentricBudgetRing,
  trend_chart: TrendChart,
  vendor_cards: VendorCards,
  lead_source_breakdown: LeadSourceBreakdown,
  construction_timeline: ConstructionTimeline,
  cash_flow_forecast: CashFlowForecast,
};

const WIDE_WIDGETS = new Set([
  'line_chart',
  'bar_chart',
  'table',
  'heatmap',
  'funnel',
  'trend_chart',
  'construction_timeline',
  'cash_flow_forecast',
]);

const GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-3',
  4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6',
};

const containerAnim = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemAnim = {
  hidden: { opacity: 0, y: 15, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 150, damping: 20 },
  },
};

function SectionLabel({ section }: { section: any }) {
  if (!section.label) return null;
  return (
    <div className="mb-5 flex items-center gap-2">
      <span className="bg-premium-gradient h-4 w-1 rounded-full" />
      <h3 className="section-title text-[var(--foreground-muted)]">{section.label}</h3>
      {section.description && (
        <span className="text-xs text-[var(--foreground-muted)] opacity-60">
          — {section.description}
        </span>
      )}
    </div>
  );
}

function WidgetError({ type }: { type: string }) {
  return (
    <div className="card-premium flex min-h-[200px] items-center justify-center border border-red-500/20">
      <div className="text-center">
        <AlertTriangle size={20} className="mx-auto mb-2 text-red-400" />
        <p className="text-xs text-[var(--foreground-muted)]">Could not render {type}</p>
      </div>
    </div>
  );
}

interface DashboardData {
  plan: {
    sections?: any[];
    title?: string;
    subtitle?: string;
    suggestedVoiceQueries?: string[];
    insights?: any[];
    version?: number;
  };
  data?: Record<string, any>;
  insights?: any[];
  actionItems?: any[];
}

function normaliseInsights(raw: any[]): Array<{ summary: string; severity?: string }> {
  return raw.map((item) =>
    typeof item === 'string' ? { summary: item, severity: 'warning' as const } : item,
  );
}

export default function DashboardRenderer({ data }: { data: DashboardData }) {
  const router = useRouter();

  if (!data?.plan?.sections)
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-[#86868b]">
        No dashboard data available. Try asking a different question.
      </div>
    );

  const { plan, data: rawData = {}, insights: rootInsights = [], actionItems = [] } = data;

  // v2 Apple-light dashboards
  if (plan.version === 2) {
    return <DashboardRendererV2 plan={plan} />;
  }
  const [kpiSection, ...chartSections] = plan.sections ?? [];

  // Insights can come from plan.insights (AI plan) or from data.insights (legacy)
  const allInsights = normaliseInsights([...(plan.insights ?? []), ...rootInsights]);

  function handleNav(path?: string) {
    if (path) router.push(path);
  }

  return (
    <motion.div
      variants={containerAnim}
      initial="hidden"
      animate="show"
      className="flex w-full flex-col gap-8"
    >
      {/* KPI row */}
      {kpiSection && (
        <motion.div variants={itemAnim}>
          <SectionLabel section={kpiSection} />
          <div
            className={`grid gap-4 ${GRID_COLS[kpiSection.columns] ?? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6'}`}
          >
            {kpiSection.widgets.map((widget: any, wIdx: number) => {
              const Comp = WIDGET_REGISTRY[widget.type];
              if (!Comp) return null;
              return (
                <motion.div key={wIdx} variants={itemAnim} className="col-span-1">
                  <Comp {...widget} rawData={rawData} />
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Chart + table sections */}
      <motion.div variants={itemAnim} className="flex flex-col gap-8">
        {chartSections.map((section: any, sIdx: number) => (
          <motion.div key={sIdx} variants={itemAnim}>
            <SectionLabel section={section} />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {section.widgets.map((widget: any, wIdx: number) => {
                const Comp = WIDGET_REGISTRY[widget.type];
                if (!Comp) return <WidgetError key={wIdx} type={widget.type} />;

                const colClass = widget.fullWidth
                  ? 'lg:col-span-12'
                  : WIDE_WIDGETS.has(widget.type)
                    ? 'lg:col-span-8'
                    : 'lg:col-span-4';

                const navPath: string | undefined = widget.nav_path;

                return (
                  <motion.div
                    key={`${sIdx}-${wIdx}`}
                    variants={itemAnim}
                    className={`flex flex-col ${colClass} ${navPath && widget.type === 'table' ? 'cursor-pointer' : ''}`}
                    onClick={(e) => {
                      if (!navPath) return;
                      // Don't navigate when clicking inside charts — let chart interactions work
                      const t = e.target as HTMLElement;
                      if (t.closest('canvas') || t.closest('.recharts-wrapper') || t.closest('svg'))
                        return;
                      handleNav(navPath);
                    }}
                  >
                    <Comp {...widget} rawData={rawData} />
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ))}
      </motion.div>

      {allInsights.length > 0 && (
        <motion.div variants={itemAnim}>
          <AIInsightPanel insights={allInsights as any} />
        </motion.div>
      )}

      {actionItems.length > 0 && (
        <motion.div variants={itemAnim}>
          <ActionCenter actions={actionItems} />
        </motion.div>
      )}
    </motion.div>
  );
}
