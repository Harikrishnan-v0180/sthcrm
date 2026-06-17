import Link from 'next/link';
import { Compass, ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Root not-found page. Triggered by `notFound()` calls or unmatched routes.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 p-6 text-center">
      <div className="bg-brand-yellow-50 mb-6 flex size-16 items-center justify-center rounded-full">
        <Compass className="text-brand-yellow-700 size-8" />
      </div>
      <p className="text-xs font-medium tracking-widest text-neutral-500 uppercase">
        404 · Page not found
      </p>
      <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-neutral-900">
        We can&apos;t find that page
      </h1>
      <p className="mt-2 max-w-md text-sm text-neutral-600">
        The link might be stale, or you might not have access to that section
        with your current role.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className={cn(buttonVariants())}>
          Go to dashboard
          <ArrowRight className="ml-1.5 size-4" />
        </Link>
        <Link href="/leads" className={cn(buttonVariants({ variant: 'outline' }))}>
          Open leads
        </Link>
      </div>
    </div>
  );
}
