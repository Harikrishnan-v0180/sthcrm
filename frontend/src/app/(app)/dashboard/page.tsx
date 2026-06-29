'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuthStore } from '@/lib/store/auth-store';
import { dashboardApi } from '@/lib/api/client';
import { KpiTile } from '@/components/dashboard/kpi-tile';
import { MorningBriefCard } from '@/components/dashboard/morning-brief-card';
import { PipelineVelocityChart } from '@/components/dashboard/pipeline-velocity-chart';
import { SourceDonutChart } from '@/components/dashboard/source-donut-chart';
import { ConversionTable } from '@/components/dashboard/conversion-table';
import { OverdueList } from '@/components/dashboard/overdue-list';
import { CallOverviewChart } from '@/components/dashboard/call-overview-chart';
import { AgentActivity } from '@/components/dashboard/agent-activity';
import { QuickAccess } from '@/components/dashboard/quick-access';
import { PinnedCampaigns } from '@/components/dashboard/pinned-campaigns';
import { DashboardKpiSection, DashboardKpiSectionSkeleton } from '@/components/dashboard/dashboard-kpi-section';
import { BookingConversion } from '@/components/dashboard/booking-conversion';
import { CollectionsProgress } from '@/components/dashboard/collections-progress';
import { SiteVisitTrend } from '@/components/dashboard/site-visit-trend';
import { ProjectsAtGlance } from '@/components/dashboard/projects-at-glance';
import { RevenueLeakage } from '@/components/dashboard/revenue-leakage';
import { RevenueTrendLive } from '@/components/dashboard/revenue-trend-live';
import { ProjectPerformanceComparison } from '@/components/dashboard/project-performance-comparison';
import { RevenueForecast } from '@/components/dashboard/revenue-forecast';
import { CompactSalesRanking } from '@/components/dashboard/compact-sales-ranking';
import { RoleTrainingPerformance } from '@/components/dashboard/role-training-performance';
import { LeadResponseHeatmap } from '@/components/dashboard/lead-response-heatmap';
import { useDashboardSnapshot } from '@/hooks/use-dashboard-snapshot';
import { useDashboardLiveStream } from '@/hooks/use-dashboard-live-stream';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ClipboardCheck,
  Users,
  MapPin,
  Bookmark,
  PieChart,
  AlertTriangle,
  TrendingUp,
  PhoneCall,
  Sparkles,
  Pin,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const MANAGER_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD']);
const SPEED_BRIEF_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD']);

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const isManager = user ? MANAGER_ROLES.has(user.role) : false;

  // Connect to live SSE stream for real-time dashboard updates
  useDashboardLiveStream({ enabled: true });

  // Fire Speed AI morning brief once per calendar day for founder/sales-head
  useEffect(() => {
    if (!user || !SPEED_BRIEF_ROLES.has(user.role)) return;
    const today = new Date().toISOString().slice(0, 10);
    const key = `speed_brief_date_${user.id}`;
    if (localStorage.getItem(key) === today) return;
    const timer = setTimeout(() => {
      localStorage.setItem(key, today);
      window.dispatchEvent(new CustomEvent('speed:morning-brief'));
    }, 2000);
    return () => clearTimeout(timer);
  }, [user]);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* ── Page header ─────────────────────────────────────────────── */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-foreground">
            {isManager ? 'Team dashboard' : 'Your dashboard'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {today} · Good day, {firstName}.
          </p>
        </div>
        <QuickAccess />
      </header>

      {isManager ? (
        <Tabs defaultValue="manager">
          <TabsList>
            <TabsTrigger value="manager">Team view</TabsTrigger>
            <TabsTrigger value="executive">My view</TabsTrigger>
          </TabsList>
          <TabsContent value="manager" className="mt-4">
            <ManagerDashboard />
          </TabsContent>
          <TabsContent value="executive" className="mt-4">
            <ExecutiveDashboard />
          </TabsContent>
        </Tabs>
      ) : (
        <ExecutiveDashboard />
      )}
    </div>
  );
}

/**
 * Reusable right-rail wrapper for the Morning Brief. Sticky on lg+ so the
 * AI notifier (deadlines, overdues, appointments, chat) stays in view as
 * the user scrolls through the main column. Has its own subtle header
 * matching the rest of the dashboard cards.
 */
function BriefRail() {
  return (
    <aside className="min-w-0 lg:sticky lg:top-4 lg:col-span-4 lg:h-[calc(100vh-6rem)]">
      <div className="flex h-full flex-col rounded-2xl border border-slate-200/70 bg-card shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
        <div className="flex items-center justify-between rounded-t-2xl border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Daily Brief · AI Chat</h2>
          </div>
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700"
          >
            Live
          </Badge>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden p-3">
          <MorningBriefCard />
        </div>
      </div>
    </aside>
  );
}

// ── Executive ─────────────────────────────────────────────────────────

function ExecutiveDashboard() {
  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['dashboard-executive'],
    queryFn: () => dashboardApi.executive().then((res) => res.data),
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  const { data: snapshot, isLoading: snapshotLoading } = useDashboardSnapshot();

  if (isLoading) return <DashboardSkeleton variant="executive" />;
  if (isError || !dashboard) return <DashboardError />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* ── Left main column (col-span-8) ─────────────────────────── */}
      <div className="min-w-0 space-y-6 overflow-x-clip lg:col-span-8">
        {/* ── KPI rows: 5 insight cards + 8 operational summary cards ─── */}
        <section>
          {snapshotLoading || !snapshot ? (
            <DashboardKpiSectionSkeleton />
          ) : (
            <DashboardKpiSection tickers={snapshot.tickers} kpis={snapshot.kpis} />
          )}
        </section>

        {/* ── Revenue Trend Live ────────────────────────────────── */}
        <section>
          <RevenueTrendLive />
        </section>

        {/* ── Site visit trend ─────────────────────────────────── */}
        <section>
          <SiteVisitTrend />
        </section>

        {/* KPI band */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="Calls today"
            value={String(dashboard.callsToday)}
            icon={PhoneCall}
            hint="Logged today"
          />
          <KpiTile
            label="Tasks due today"
            value={String(dashboard.tasksDueToday)}
            icon={ClipboardCheck}
            hint="Pending follow-ups"
          />
          <KpiTile
            label="New leads"
            value={String(dashboard.newLeadsToday)}
            icon={Users}
            hint="Inbound today"
            variant="yellow"
          />
          <KpiTile
            label="Active site visits"
            value={String(dashboard.visitsToday)}
            icon={MapPin}
            hint="Scheduled today"
          />
        </section>

        {/* Hero card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <PhoneCall className="size-4 text-muted-foreground" />
              Calls this week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CallOverviewChart
              total={dashboard.callsTotal}
              connected={dashboard.callsConnected}
              connectRate={dashboard.connectRate}
            />
          </CardContent>
        </Card>

        {/* Bookings + pinned campaigns */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Bookmark className="size-4 text-muted-foreground" />
                Revenue target
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <p className="font-display text-5xl font-semibold text-foreground tabular-nums">
                  {dashboard.bookingsThisMonth}
                </p>
                <p className="mb-1 text-sm font-medium text-muted-foreground">
                  / {dashboard.monthlyTarget} bookings
                </p>
              </div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all duration-1000 ease-out"
                  style={{ width: `${dashboard.targetProgress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {dashboard.targetProgress.toFixed(1)}% achieved this month
              </p>
            </CardContent>
          </Card>

          <Card className="sm:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Pin className="size-4 text-muted-foreground" />
                Pinned campaigns
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PinnedCampaigns />
            </CardContent>
          </Card>
        </section>
      </div>

      {/* ── Right rail: Daily Brief + AI Chat ─────────────────────── */}
      <BriefRail />
    </div>
  );
}

// ── Manager ───────────────────────────────────────────────────────────

function ManagerDashboard() {
  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ['dashboard-manager'],
    queryFn: () => dashboardApi.manager().then((res) => res.data),
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  const { data: snapshot, isLoading: snapshotLoading } = useDashboardSnapshot();

  if (isLoading) return <DashboardSkeleton variant="manager" />;
  if (isError || !dashboard) return <DashboardError />;

  const totalOverdue = dashboard.overdueFollowups.reduce((sum, o) => sum + o.overdueCount, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* ── Left main column ──────────────────────────────────────── */}
      <div className="min-w-0 space-y-6 overflow-x-clip lg:col-span-8">
        {/* ── KPI rows: 5 insight cards + 8 operational summary cards ─── */}
        <section>
          {snapshotLoading || !snapshot ? (
            <DashboardKpiSectionSkeleton />
          ) : (
            <DashboardKpiSection tickers={snapshot.tickers} kpis={snapshot.kpis} />
          )}
        </section>

        {/* ── Revenue Trend Live ────────────────────────────────── */}
        <section>
          <RevenueTrendLive />
        </section>

        {/* ── Booking conversion + Collections progress ─────────── */}
        {snapshot && (
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <BookingConversion data={snapshot.bookingConversion} />
            <CollectionsProgress data={snapshot.collectionsProgress} />
          </section>
        )}

        {/* ── Site visit trend ─────────────────────────────────── */}
        <section>
          <SiteVisitTrend />
        </section>

        {/* ── Project Performance + Revenue Forecast ──────────────────────── */}
        <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <ProjectPerformanceComparison />
          </div>
          <div className="xl:col-span-5">
            <RevenueForecast />
          </div>
        </section>


        {/* Pipeline velocity */}
        <section>
          <VelocityPanel />
        </section>

        {/* Source mix + call overview */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <PieChart className="size-4 text-muted-foreground" />
                Lead source mix (30d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SourceDonutChart data={dashboard.leadSourceMix} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <PhoneCall className="size-4 text-muted-foreground" />
                Calls (7d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dashboard.callOverview ? (
                <CallOverviewChart
                  total={dashboard.callOverview.total}
                  connected={dashboard.callOverview.connected}
                  connectRate={dashboard.callOverview.connectRate}
                />
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No call data yet.</p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* ── Lead Response Heatmap + Role Training ────────────────────────── */}
        <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <LeadResponseHeatmap />
          </div>
          <div className="xl:col-span-5">
            <RoleTrainingPerformance />
          </div>
        </section>

        {/* ── Sales ranking (compact) ───────────────────────────────────────── */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <CompactSalesRanking />
          </div>
        </section>

        {/* Conversion table + overdue */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <TrendingUp className="size-4 text-muted-foreground" />
                Conversion by executive (30d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ConversionTable data={dashboard.conversionByExecutive} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <AlertTriangle className="size-4 text-destructive" />
                Overdue follow-ups
                {totalOverdue > 0 && (
                  <Badge variant="destructive" className="ml-auto text-xs">
                    {totalOverdue}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OverdueList data={dashboard.overdueFollowups} />
            </CardContent>
          </Card>
        </section>

        {/* ── Projects at a glance + Revenue leakage ───────────── */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ProjectsAtGlance />
          <RevenueLeakage />
        </section>

        {/* Team activity + pinned campaigns */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Users className="size-4 text-muted-foreground" />
                Team activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AgentActivity />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Pin className="size-4 text-muted-foreground" />
                Pinned campaigns
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PinnedCampaigns />
            </CardContent>
          </Card>
        </section>
      </div>

      {/* ── Right rail: Daily Brief + AI Chat ─────────────────────── */}
      <BriefRail />
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────

function DashboardError() {
  return (
    <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200/70 bg-white p-8 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
      <div className="text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-slate-50">
          <AlertTriangle className="size-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium text-foreground">Unable to load dashboard data.</p>
        <p className="mt-1 text-xs text-muted-foreground">Please retry or refresh the page.</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

function DashboardSkeleton({ variant }: { variant: 'executive' | 'manager' }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-6 lg:col-span-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-32 rounded-xl border border-border" />
          ))}
        </div>
        <div className="skeleton-shimmer h-72 rounded-xl border border-border" />
        {variant === 'manager' && (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="skeleton-shimmer h-72 rounded-xl border border-border" />
              <div className="skeleton-shimmer h-72 rounded-xl border border-border" />
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="skeleton-shimmer h-72 rounded-xl border border-border" />
              <div className="skeleton-shimmer h-72 rounded-xl border border-border" />
            </div>
          </>
        )}
      </div>
      <div className="skeleton-shimmer h-[calc(100vh-6rem)] rounded-xl border border-border lg:col-span-4" />
    </div>
  );
}

function VelocityPanel() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['pipeline-velocity'],
    queryFn: () => dashboardApi.pipelineVelocity().then((r) => r.data),
  });

  if (isLoading) {
    return <div className="skeleton-shimmer h-[320px] rounded-xl border border-border" />;
  }
  if (isError || !data) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-foreground">
          <TrendingUp className="size-4 text-muted-foreground" />
          Pipeline velocity
        </CardTitle>
        <CardDescription>
          Average time leads spend in each stage and the conversion rate to the next stage.
          Identifies the slowest and the leakiest steps in the funnel.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <PipelineVelocityChart data={data.stages} />
      </CardContent>
    </Card>
  );
}
