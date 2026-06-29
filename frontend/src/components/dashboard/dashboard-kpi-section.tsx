'use client';

import { Flame, TrendingUp, Landmark, BarChart3, MapPin } from 'lucide-react';
import type { TickersResponse, KpisResponse } from '@/lib/api/types';
import { DashboardInsightCard } from './dashboard-insight-card';
import { DashboardSummaryCard } from './dashboard-summary-card';

interface DashboardKpiSectionProps {
  tickers: TickersResponse;
  kpis: KpisResponse;
}

export function DashboardKpiSection({ tickers, kpis }: DashboardKpiSectionProps) {
  const insightCards = [
    {
      key: 'leads',
      title: 'Lead Growth',
      value: tickers.hotLeads.value,
      delta: tickers.hotLeads.changePercent,
      trendDirection: tickers.hotLeads.changeDirection,
      subtitle: 'vs previous 30 days',
      icon: Flame,
      iconColorClass: 'text-orange-500 bg-orange-50',
    },
    {
      key: 'site-visit',
      title: 'Site Visit Rate',
      value: tickers.siteVisitRate.value,
      delta: tickers.siteVisitRate.changePercent,
      trendDirection: tickers.siteVisitRate.changeDirection,
      subtitle: 'vs previous 30 days',
      icon: MapPin,
      iconColorClass: 'text-sky-600 bg-sky-50',
    },
    {
      key: 'bookings',
      title: 'Booking Conversion',
      value: tickers.bookingVelocity.value,
      delta: tickers.bookingVelocity.changePercent,
      trendDirection: tickers.bookingVelocity.changeDirection,
      subtitle: 'vs previous 30 days',
      icon: TrendingUp,
      iconColorClass: 'text-[#5b5ceb] bg-indigo-50',
    },
    {
      key: 'collections',
      title: 'Collection Rate',
      value: tickers.collectionRate.value,
      delta: tickers.collectionRate.changePercent,
      trendDirection: tickers.collectionRate.changeDirection,
      subtitle: 'vs previous month',
      icon: Landmark,
      iconColorClass: 'text-emerald-600 bg-emerald-50',
    },
    {
      key: 'conversion',
      title: 'Team Conversion',
      value: tickers.conversionTrend.value,
      delta: tickers.conversionTrend.changePercent,
      trendDirection: tickers.conversionTrend.changeDirection,
      subtitle: 'vs previous 30 days',
      icon: BarChart3,
      iconColorClass: 'text-purple-600 bg-purple-50',
    },
  ];

  const summaryCards = [
    kpis.activeProjects,
    kpis.newLeads,
    kpis.pipelineTotal,
    kpis.visitsToday,
    kpis.bookingsThisMonth,
    kpis.teamConversion,
    kpis.collectionsThisMonth,
    kpis.outstandingAmount,
  ];

  return (
    <div className="space-y-4">
      {/* Row 1 — 5 percentage insight cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {insightCards.map(({ key, ...cardProps }) => (
          <DashboardInsightCard key={key} {...cardProps} />
        ))}
      </div>

      {/* Row 2 — 8 operational summary cards (4 per row within the content column) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <DashboardSummaryCard key={card.id} card={card} />
        ))}
      </div>
    </div>
  );
}

export function DashboardKpiSectionSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[140px] animate-pulse rounded-xl bg-secondary" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-[132px] animate-pulse rounded-xl bg-secondary" />
        ))}
      </div>
    </div>
  );
}
