'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { intelligenceApi } from '@/lib/api/client';
import { DASHBOARD_QUERY_KEYS } from './use-dashboard-snapshot';

type LiveStatus = 'connecting' | 'connected' | 'disconnected';

interface UseDashboardLiveStreamOptions {
  enabled?: boolean;
  onStatusChange?: (status: LiveStatus) => void;
}

export function useDashboardLiveStream(options: UseDashboardLiveStreamOptions = {}) {
  const { enabled = true, onStatusChange } = options;
  const queryClient = useQueryClient();
  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCount = useRef(0);

  const connect = useCallback(() => {
    if (typeof window === 'undefined') return;

    const es = intelligenceApi.liveStream();
    esRef.current = es;
    onStatusChange?.('connecting');

    es.addEventListener('connected', () => {
      retryCount.current = 0;
      onStatusChange?.('connected');
    });

    // Invalidate relevant queries when the backend pushes an update
    es.addEventListener('KPI_UPDATED', () => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.kpis });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.snapshot });
    });

    es.addEventListener('BOOKING_CREATED', () => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.snapshot });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.funnel });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.tickers });
    });

    es.addEventListener('TICKER_UPDATED', () => {
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.tickers });
    });

    es.onerror = () => {
      es.close();
      esRef.current = null;
      onStatusChange?.('disconnected');

      // Exponential back-off reconnect (max 30s)
      const delay = Math.min(1000 * Math.pow(2, retryCount.current), 30_000);
      retryCount.current += 1;
      retryRef.current = setTimeout(connect, delay);
    };
  }, [queryClient, onStatusChange]);

  useEffect(() => {
    if (!enabled) return;
    connect();
    return () => {
      esRef.current?.close();
      esRef.current = null;
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, [enabled, connect]);
}
