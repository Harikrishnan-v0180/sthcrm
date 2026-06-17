'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/auth-store';
import { dashboardApi } from '@/lib/api/client';
import { KpiTile } from '@/components/dashboard/kpi-tile';
import { MorningBriefCard } from '@/components/dashboard/morning-brief-card';
import { PipelineFunnelChart } from '@/components/dashboard/pipeline-funnel-chart';
import { PipelineVelocityChart } from '@/components/dashboard/pipeline-velocity-chart';
import { SourceDonutChart } from '@/components/dashboard/source-donut-chart';
import { ConversionTable } from '@/components/dashboard/conversion-table';
import { OverdueList } from '@/components/dashboard/overdue-list';
import { CallOverviewChart } from '@/components/dashboard/call-overview-chart';
import { AgentActivity } from '@/components/dashboard/agent-activity';
import { LeadsByStagePanel } from '@/components/dashboard/leads-by-stage-panel';
import { QuickAccess } from '@/components/dashboard/quick-access';
import { PinnedCampaigns } from '@/components/dashboard/pinned-campaigns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ClipboardCheck,
  Users,
  MapPin,
  Bookmark,
  Percent,
  BarChart3,
  PieChart,
  AlertTriangle,
  TrendingUp,
  PhoneCall,
  Sparkles,
  Pin,
  ListChecks,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const MANAGER_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD']);

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const isManager = user ? MANAGER_ROLES.has(user.role) : false;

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
          <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
            {isManager ? 'Team dashboard' : 'Your dashboard'}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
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
    <aside className="lg:sticky lg:top-4 lg:col-span-4 lg:h-[calc(100vh-6rem)]">
      <div className="flex h-full flex-col rounded-xl border border-neutral-200 bg-white">
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="text-brand-yellow-500 size-4" />
            <h2 className="text-sm font-semibold text-neutral-900">Daily Brief · AI Chat</h2>
          </div>
          <Badge variant="outline" className="bg-emerald-50 text-[10px] text-emerald-700">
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
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['dashboard-executive'],
    queryFn: () => dashboardApi.executive().then((res) => res.data),
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  if (isLoading || !dashboard) return <DashboardSkeleton variant="executive" />;

  const totalActiveLeads = dashboard.activeLeadsByStage.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* ── Left main column (col-span-8) ─────────────────────────── */}
      <div className="space-y-6 lg:col-span-8">
        {/* KPI band */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="Tasks due today"
            value={String(dashboard.tasksDueToday)}
            icon={ClipboardCheck}
            hint="Your follow-ups"
          />
          <KpiTile
            label="Active leads"
            value={String(totalActiveLeads)}
            icon={Users}
            hint="In your pipeline"
          />
          <KpiTile
            label="Visits this week"
            value={String(dashboard.siteVisitsThisWeek)}
            icon={MapPin}
          />
          <KpiTile
            label="Conversion (30d)"
            value={`${dashboard.conversionRateLast30Days}%`}
            icon={Percent}
            variant="yellow"
            hint="Booked / total leads"
          />
        </section>

        {/* Hero card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <PhoneCall className="size-4 text-neutral-500" />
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

        {/* Leads by stage */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4 text-neutral-500" />
              Leads by stage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LeadsByStagePanel stages={dashboard.activeLeadsByStage} />
          </CardContent>
        </Card>

        {/* Bookings + pinned campaigns */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bookmark className="size-4 text-neutral-500" />
                Bookings this month
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-display text-5xl font-semibold tabular-nums text-neutral-900">
                {dashboard.bookingsThisMonth}
              </p>
              <p className="mt-2 text-xs text-neutral-500">
                Personal · this calendar month
              </p>
            </CardContent>
          </Card>

          <Card className="sm:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Pin className="size-4 text-neutral-500" />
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
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['dashboard-manager'],
    queryFn: () => dashboardApi.manager().then((res) => res.data),
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  if (isLoading || !dashboard) return <DashboardSkeleton variant="manager" />;

  const pipelineTotal = dashboard.pipelineFunnel.reduce((sum, s) => sum + s.count, 0);
  const totalOverdue = dashboard.overdueFollowups.reduce((sum, o) => sum + o.overdueCount, 0);
  const avgConversion =
    dashboard.conversionByExecutive.length > 0
      ? dashboard.conversionByExecutive.reduce((sum, e) => sum + e.conversionRate, 0) /
        dashboard.conversionByExecutive.length
      : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* ── Left main column ──────────────────────────────────────── */}
      <div className="space-y-6 lg:col-span-8">
        {/* KPI band */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="Pipeline total"
            value={String(pipelineTotal)}
            icon={Users}
            hint="Active leads · all stages"
          />
          <KpiTile
            label="Visits today"
            value={String(dashboard.teamVisits.today)}
            icon={MapPin}
            hint={`This week: ${dashboard.teamVisits.thisWeek}`}
          />
          <KpiTile
            label="Bookings this month"
            value={String(dashboard.teamBookings.thisMonth)}
            icon={Bookmark}
            hint="Team booked"
            variant="red"
          />
          <KpiTile
            label="Team conversion"
            value={`${avgConversion.toFixed(1)}%`}
            icon={Percent}
            variant="yellow"
            hint="30-day avg across reps"
          />
        </section>

        {/* Funnel + leads by stage */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="size-4 text-neutral-500" />
                Pipeline funnel
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PipelineFunnelChart data={dashboard.pipelineFunnel} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="size-4 text-neutral-500" />
                Leads by stage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LeadsByStagePanel stages={dashboard.pipelineFunnel} />
            </CardContent>
          </Card>
        </section>

        {/* Pipeline velocity — avg days per stage + stage-to-stage conversion */}
        <section>
          <VelocityPanel />
        </section>

        {/* Source mix + call overview */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <PieChart className="size-4 text-neutral-500" />
                Lead source mix (30d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SourceDonutChart data={dashboard.leadSourceMix} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <PhoneCall className="size-4 text-neutral-500" />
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
                <p className="py-8 text-center text-sm text-neutral-500">No call data yet.</p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Conversion table + overdue */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-neutral-500" />
                Conversion by executive (30d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ConversionTable data={dashboard.conversionByExecutive} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="text-brand-red-500 size-4" />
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

        {/* Team activity + pinned campaigns */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-neutral-500" />
                Team activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AgentActivity />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Pin className="size-4 text-neutral-500" />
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

function DashboardSkeleton({ variant }: { variant: 'executive' | 'manager' }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-32 rounded-xl border border-neutral-200" />
          ))}
        </div>
        <div className="skeleton-shimmer h-72 rounded-xl border border-neutral-200" />
        {variant === 'manager' && (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="skeleton-shimmer h-72 rounded-xl border border-neutral-200" />
              <div className="skeleton-shimmer h-72 rounded-xl border border-neutral-200" />
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="skeleton-shimmer h-72 rounded-xl border border-neutral-200" />
              <div className="skeleton-shimmer h-72 rounded-xl border border-neutral-200" />
            </div>
          </>
        )}
      </div>
      <div className="skeleton-shimmer h-[calc(100vh-6rem)] rounded-xl border border-neutral-200 lg:col-span-4" />
    </div>
  );
}

function VelocityPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-velocity'],
    queryFn: () => dashboardApi.pipelineVelocity().then((r) => r.data),
  });

  if (isLoading) {
    return <div className="skeleton-shimmer h-[320px] rounded-xl border border-neutral-200" />;
  }
  if (!data) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="size-4 text-neutral-500" />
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
