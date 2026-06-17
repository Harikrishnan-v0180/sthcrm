import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
  /** Visible label, e.g. "Leads" or "Ramesh Kumar" */
  label: string;
  /** Optional href — omit for the current page (rendered as plain text). */
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Slim breadcrumb trail. Place above a detail page's H1.
 *
 * The first item is always the dashboard "home" link, so callers only need
 * to pass the trail *after* the dashboard:
 *   <Breadcrumbs items={[{label: 'Leads', href: '/leads'}, {label: lead.fullName}]} />
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn('text-xs', className)}>
      <ol className="flex flex-wrap items-center gap-1 text-neutral-500">
        <li className="flex items-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
          >
            <Home className="size-3.5" />
            <span className="sr-only">Dashboard</span>
          </Link>
        </li>
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1">
              <ChevronRight className="size-3 text-neutral-300" />
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="max-w-[40ch] truncate rounded px-1 py-0.5 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="max-w-[40ch] truncate font-medium text-neutral-900"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
