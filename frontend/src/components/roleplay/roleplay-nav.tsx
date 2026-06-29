'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mic, History, BarChart3, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { label: 'New Session', href: '/roleplay', icon: Mic },
  { label: 'My Sessions', href: '/roleplay/history', icon: History },
  { label: 'Analytics', href: '/roleplay/analytics', icon: BarChart3 },
  { label: 'Session Builder', href: '/roleplay/builder', icon: Sparkles },
];

export function RolePlayNav() {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 p-1">
      {TABS.map(({ label, href, icon: Icon }) => {
        // Exact match for /roleplay (new session), prefix match for sub-paths
        const active = href === '/roleplay' ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700',
            )}
          >
            <Icon className={cn('size-3.5', active ? 'text-brand-red-600' : 'text-neutral-400')} />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
