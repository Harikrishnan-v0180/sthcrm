'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Root error boundary for the App Router. Catches any uncaught error in a
 * route segment, replaces the white screen with a branded apology + reload.
 *
 * Per Next.js 16: must be a Client Component, must accept `error` and
 * `reset` props.
 *
 * ChunkLoadError recovery: when Turbopack/Webpack fails to load a lazy
 * chunk (e.g. after a dev server restart), a full page reload fetches fresh
 * chunk manifests. The "Reload page" button is shown for these failures.
 * reset() alone is insufficient because the stale chunk URL is cached by
 * the browser's module loader and won't be re-fetched without a reload.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surfaces in CloudWatch / browser console; later we can hook this up
    // to Sentry without changing the UI.
    console.error('Root error boundary caught:', error);
  }, [error]);

  // ChunkLoadError: the browser failed to fetch a lazy JS chunk.
  // A full reload forces the browser to re-request the chunk manifest and
  // download fresh files. reset() alone cannot recover this because the
  // failed module URL stays in the browser's module cache.
  const isChunkError =
    error.name === 'ChunkLoadError' ||
    /loading chunk|failed to fetch dynamically imported module/i.test(
      error.message ?? '',
    );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="bg-rose-50 mb-6 flex size-16 items-center justify-center rounded-full">
        <AlertTriangle className="text-rose-600 size-8" />
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        {isChunkError
          ? 'A page chunk failed to load — this usually means the app was updated. Reload to get the latest version.'
          : 'The CRM hit an unexpected error. Try again — if it keeps happening, please reach out to your admin with the reference code below.'}
      </p>

      {error.digest && (
        <p className="mt-3 font-mono text-xs text-slate-500">
          ref: {error.digest}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {isChunkError ? (
          <Button onClick={() => window.location.reload()}>
            <RefreshCw className="mr-1.5 size-4" />
            Reload page
          </Button>
        ) : (
          <Button onClick={reset}>
            <RotateCcw className="mr-1.5 size-4" />
            Try again
          </Button>
        )}
        <Link href="/dashboard" className={cn(buttonVariants({ variant: 'outline' }))}>
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
