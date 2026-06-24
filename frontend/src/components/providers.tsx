'use client';

import { QueryClient, QueryClientProvider, keepPreviousData } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { useState } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // 5 min stale — most master-data (projects, users, sources, CPs,
            // templates, workflow rules) barely changes within a session.
            // Pages needing fresh data (recent calls, broadcast history) set
            // refetchInterval per-query.
            staleTime: 5 * 60 * 1000,
            // Keep queries in memory for 15 min after last use. Makes back/
            // forward navigation feel instant — no spinner, just show what
            // you saw last time, then revalidate in the background.
            gcTime: 15 * 60 * 1000,
            // Don't refetch on tab focus or network blip — neither is a
            // reliable signal that the data changed on the server.
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            // Show previous data while a new query loads (e.g. when filters
            // change). Eliminates blank spinners that make the app feel slow.
            placeholderData: keepPreviousData,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
