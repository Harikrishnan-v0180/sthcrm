'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import {
  Users as UsersIcon,
  Building2,
  Megaphone,
  Workflow,
  Inbox,
  UsersRound,
  Zap,
  MessageSquareText,
} from 'lucide-react';
import { useAuthStore } from '@/lib/store/auth-store';
import { cn } from '@/lib/utils';

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD']);

const ADMIN_TABS = [
  { label: 'Users', href: '/admin/users', icon: UsersIcon },
  { label: 'Teams', href: '/admin/teams', icon: UsersRound },
  { label: 'Projects', href: '/admin/projects', icon: Building2 },
  { label: 'Lead Sources', href: '/admin/sources', icon: Inbox },
  { label: 'Campaigns', href: '/admin/campaigns', icon: Megaphone },
  { label: 'WhatsApp Templates', href: '/admin/whatsapp-templates', icon: MessageSquareText },
  { label: 'Pipeline Config', href: '/admin/pipeline', icon: Workflow },
  { label: 'Automation', href: '/admin/workflows', icon: Zap },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuthStore();

  useEffect(() => {
    if (user && !ADMIN_ROLES.has(user.role)) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  if (!user || !ADMIN_ROLES.has(user.role)) {
    return null;
  }

  return (
    <div className="space-y-6">
      <nav
        aria-label="Admin sections"
        className="-mx-4 overflow-x-auto border-b border-neutral-200 px-4 sm:mx-0 sm:px-0"
      >
        <ul className="flex min-w-max gap-1">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href || pathname.startsWith(tab.href + '/');
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  className={cn(
                    'flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'border-brand-navy-600 text-brand-navy-700'
                      : 'border-transparent text-neutral-600 hover:border-neutral-200 hover:text-neutral-900',
                  )}
                >
                  <Icon className="size-4" />
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div>{children}</div>
    </div>
  );
}
