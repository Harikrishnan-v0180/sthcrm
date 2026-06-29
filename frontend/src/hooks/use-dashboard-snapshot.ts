'use client';

import { useQuery } from '@tanstack/react-query';
import { intelligenceApi } from '@/lib/api/client';
import type { LeadResponseHeatmapResponse } from '@/lib/api/types';

export const DASHBOARD_QUERY_KEYS = {
  snapshot: ['dashboard', 'intelligence', 'snapshot'] as const,
  tickers: ['dashboard', 'intelligence', 'tickers'] as const,
  kpis: ['dashboard', 'intelligence', 'kpis'] as const,
  revenueSeries: (metric: string, period: string) =>
    ['dashboard', 'intelligence', 'revenue-series', metric, period] as const,
  funnel: ['dashboard', 'intelligence', 'funnel'] as const,
  bookingConversion: ['dashboard', 'intelligence', 'booking-conversion'] as const,
  collectionsProgress: ['dashboard', 'intelligence', 'collections-progress'] as const,
  siteVisitTrend: (period: string) =>
    ['dashboard', 'intelligence', 'site-visit-trend', period] as const,
  teamPerformance: (rankBy: string) =>
    ['dashboard', 'intelligence', 'team-performance', rankBy] as const,
  projectsAtGlance: ['dashboard', 'intelligence', 'projects-at-glance'] as const,
  revenueLeakage: ['dashboard', 'intelligence', 'revenue-leakage'] as const,
  collectionAging: ['dashboard', 'intelligence', 'collection-aging'] as const,
  roleplayPerformance: ['dashboard', 'intelligence', 'roleplay-performance'] as const,
  projectPerformance: ['dashboard', 'intelligence', 'project-performance'] as const,
  leadResponseHeatmap: (metric: string, viewMode: string, dateFrom?: string, dateTo?: string) =>
    ['dashboard', 'intelligence', 'lead-response-heatmap', metric, viewMode, dateFrom ?? '', dateTo ?? ''] as const,
};

const REFETCH_INTERVAL = 60_000; // 60s polling fallback

export function useDashboardSnapshot() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.snapshot,
    queryFn: () => intelligenceApi.snapshot().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useDashboardTickers() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.tickers,
    queryFn: () => intelligenceApi.tickers().then((r) => r.data),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

export function useDashboardKpis() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.kpis,
    queryFn: () => intelligenceApi.kpis().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useRevenueSeries(metric = 'Bookings', period = '1M') {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.revenueSeries(metric, period),
    queryFn: () => intelligenceApi.revenueSeries(metric, period).then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useDashboardFunnel() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.funnel,
    queryFn: () => intelligenceApi.funnel().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useSiteVisitTrend(period = '1M') {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.siteVisitTrend(period),
    queryFn: () => intelligenceApi.siteVisitTrend(period).then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useTeamPerformance(rankBy = 'Bookings') {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.teamPerformance(rankBy),
    queryFn: () => intelligenceApi.teamPerformance(rankBy).then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useProjectsAtGlance() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.projectsAtGlance,
    queryFn: () => intelligenceApi.projectsAtGlance().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useRevenueLeakage() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.revenueLeakage,
    queryFn: () => intelligenceApi.revenueLeakage().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useCollectionAging() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.collectionAging,
    queryFn: () => intelligenceApi.collectionAging().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useRoleplayPerformance() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.roleplayPerformance,
    queryFn: () => intelligenceApi.roleplayPerformance().then((r) => r.data),
    refetchInterval: REFETCH_INTERVAL,
    staleTime: 30_000,
  });
}

export function useProjectPerformance() {
  return useQuery({
    queryKey: [DASHBOARD_QUERY_KEYS.projectPerformance],
    queryFn: () => intelligenceApi.projectPerformance().then((r) => r.data),
    staleTime: 30_000,
    refetchInterval: REFETCH_INTERVAL,
  });
}

export function useLeadResponseHeatmap(params: {
  metric?: string;
  viewMode?: string;
  dateFrom?: string;
  dateTo?: string;
  projectId?: string;
  teamId?: string;
  employeeId?: string;
  leadSource?: string;
}) {
  const metric   = params.metric   ?? 'FRT';
  const viewMode = params.viewMode ?? 'DAY_HOUR';
  return useQuery<LeadResponseHeatmapResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.leadResponseHeatmap(metric, viewMode, params.dateFrom, params.dateTo),
    queryFn: () => intelligenceApi.leadResponseHeatmap({ metric, viewMode, ...params }).then((r) => r.data),
    staleTime: 60_000,
    refetchInterval: REFETCH_INTERVAL,
  });
}
