'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  Kanban,
  MapPin,
  ListChecks,
  Handshake,
  Building2,
  BarChart3,
  BookOpen,
  Trophy,
  Monitor,
  Phone,
  ShieldCheck,
  Sparkles,
  Megaphone,
  MessagesSquare,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store/auth-store';
import { tasksApi } from '@/lib/api/client';
import type { UserRole } from '@/lib/api/types';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles?: UserRole[];
  external?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', href: '/leads', icon: Users },
  { label: 'Pipeline', href: '/pipeline', icon: Kanban },
  { label: 'Site Visits', href: '/visits', icon: MapPin },
  { label: 'Tasks', href: '/tasks', icon: ListChecks },
  { label: 'Calls', href: '/calls', icon: Phone },
  { label: 'WhatsApp', href: '/whatsapp', icon: Megaphone },
  {
    label: 'Channel Partners',
    href: '/channel-partners',
    icon: Handshake,
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER', 'TELE_CALLER', 'AUDITOR'],
  },
  {
    label: 'Projects',
    href: '/admin/projects',
    icon: Building2,
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
  {
    label: 'Reports',
    href: '/reports',
    icon: BarChart3,
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR'],
  },
  {
    label: 'Knowledge Base',
    href: '/knowledge-base',
    icon: BookOpen,
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE', 'CP_MANAGER'],
  },
  { label: 'Performance', href: '/leaderboard', icon: Trophy },
  { label: 'Mentor', href: '/mentor', icon: Sparkles },
  { label: 'Role-Play', href: '/roleplay', icon: MessagesSquare },
  {
    label: 'War Room',
    href: '/war-room',
    icon: Monitor,
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER'],
    external: true,
  },
  {
    label: 'Admin',
    href: '/admin',
    icon: ShieldCheck,
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
];

const STORAGE_KEY = 'sidebar-collapsed';

interface SidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ mobile, onNavigate }: SidebarProps = {}) {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(STORAGE_KEY) === 'true';
  });

  // In mobile mode, always show expanded
  const isCollapsed = mobile ? false : collapsed;

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  }

  const { data: overdueData } = useQuery({
    queryKey: ['overdue-count'],
    queryFn: () => tasksApi.overdueCount().then((res) => res.data),
    // Overdue count is a soft signal, not a critical alert — 5 min is plenty
    // and keeps the sidebar from hammering the API on every page render.
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
  });
  const overdueCount = overdueData?.count ?? 0;

  const visibleItems = navItems.filter((item) => {
    if (!item.roles) return true;
    return user?.role !== undefined && item.roles.includes(user.role);
  });

  return (
    <aside
      className={cn(
        'relative flex flex-col border-r border-neutral-200 bg-white transition-all duration-200',
        !mobile && 'hidden lg:flex',
        mobile && 'h-full',
        isCollapsed ? 'w-16' : 'w-64',
      )}
    >
      {/* Logo area — navy ribbon underline gives it a premium "branded" feel */}
      <div className="border-brand-navy-600 flex h-16 items-center border-b-2 px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 overflow-hidden"
          onClick={onNavigate}
        >
          <img
            src="/brand/sth-icon.jpg"
            alt="Sri Tirumala Housing"
            className="size-9 shrink-0 rounded-md object-contain"
          />
          {!isCollapsed && (
            <>
              <span className="font-display text-brand-navy-600 text-lg font-semibold tracking-tight">
                STH-CRM
              </span>
              <span
                className="bg-brand-yellow-400 ml-0.5 size-1.5 shrink-0 rounded-full"
                aria-hidden="true"
              />
            </>
          )}
        </Link>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="flex flex-col gap-1">
          {visibleItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            const Icon = item.icon;
            const linkClasses = cn(
              'group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'border-brand-red-600 bg-brand-red-50 text-brand-red-700 border-l-[3px]'
                : 'text-neutral-700 hover:bg-neutral-100',
              isCollapsed && 'justify-center px-0',
            );
            const linkContent = (
              <>
                <Icon className={cn('size-5 shrink-0', isActive && 'text-brand-red-700')} />
                {!isCollapsed && (
                  <span className="flex flex-1 items-center justify-between">
                    {item.label}
                    {item.href === '/tasks' && overdueCount > 0 && (
                      <span className="bg-brand-red-600 inline-flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white">
                        {overdueCount > 9 ? '9+' : overdueCount}
                      </span>
                    )}
                  </span>
                )}
                {isCollapsed && item.href === '/tasks' && overdueCount > 0 && (
                  <span className="bg-brand-red-600 absolute top-0 right-1 inline-flex size-4 items-center justify-center rounded-full text-[8px] font-bold text-white">
                    {overdueCount > 9 ? '9+' : overdueCount}
                  </span>
                )}
              </>
            );

            return (
              <li
                key={item.href}
                className={cn('relative', isCollapsed && !mobile && 'css-tooltip')}
                data-tooltip={isCollapsed && !mobile ? item.label : undefined}
              >
                {item.external ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClasses}
                    onClick={onNavigate}
                  >
                    {linkContent}
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    className={linkClasses}
                    onClick={onNavigate}
                  >
                    {linkContent}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Collapse toggle — hidden on mobile overlay */}
      {!mobile && (
        <button
          onClick={toggleCollapsed}
          className="flex h-10 items-center justify-center border-t border-neutral-200 text-neutral-400 hover:bg-neutral-50 hover:text-neutral-600"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      )}
    </aside>
  );
}
