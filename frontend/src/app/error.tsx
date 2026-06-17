'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Root error boundary for the App Router. Catches any uncaught error in a
 * route segment, replaces the white screen with a branded apology + reload.
 *
 * Per Next.js 16: must be a Client Component, must accept `error` and
 * `reset` props.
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 p-6 text-center">
      <div className="bg-brand-red-50 mb-6 flex size-16 items-center justify-center rounded-full">
        <AlertTriangle className="text-brand-red-600 size-8" />
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm text-neutral-600">
        The CRM hit an unexpected error. Try again — if it keeps happening,
        please reach out to your admin with the reference code below.
      </p>

      {error.digest && (
        <p className="mt-3 font-mono text-xs text-neutral-500">
          ref: {error.digest}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset}>
          <RotateCcw className="mr-1.5 size-4" />
          Try again
        </Button>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: 'outline' }))}>
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
