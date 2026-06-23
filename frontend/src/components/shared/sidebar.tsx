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
  ChevronLeft,
  ChevronRight,
  FileAudio,
  Zap,
  MessagesSquare,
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
  group?: string;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'core' },
  { label: 'Leads', href: '/leads', icon: Users, group: 'core' },
  { label: 'Pipeline', href: '/pipeline', icon: Kanban, group: 'core' },
  { label: 'Site Visits', href: '/visits', icon: MapPin, group: 'core' },
  { label: 'Tasks', href: '/tasks', icon: ListChecks, group: 'core' },
  { label: 'Calls', href: '/calls', icon: Phone, group: 'engage' },
  { label: 'WhatsApp', href: '/whatsapp', icon: Megaphone, group: 'engage' },
  {
    label: 'Channel Partners',
    href: '/channel-partners',
    icon: Handshake,
    group: 'engage',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER', 'TELE_CALLER', 'AUDITOR'],
  },
  {
    label: 'Projects',
    href: '/admin/projects',
    icon: Building2,
    group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
  {
    label: 'Reports',
    href: '/reports',
    icon: BarChart3,
    group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR'],
  },
  {
    label: 'Knowledge Base',
    href: '/knowledge-base',
    icon: BookOpen,
    group: 'analytics',
    roles: [
      'SUPER_ADMIN',
      'SALES_HEAD',
      'SALES_MANAGER',
      'TEAM_LEAD',
      'SALES_EXECUTIVE',
      'CP_MANAGER',
    ],
  },
  { label: 'Performance', href: '/leaderboard', icon: Trophy, group: 'analytics' },
  { label: 'Speed', href: '/speed', icon: Zap, group: 'ai' },
  { label: 'Mentor', href: '/mentor', icon: Sparkles, group: 'ai' },
  { label: 'Meeting Notes', href: '/mom', icon: FileAudio, group: 'ai' },
  { label: 'Role-Play', href: '/roleplay', icon: MessagesSquare, group: 'ai' },
  {
    label: 'War Room',
    href: '/war-room',
    icon: Monitor,
    group: 'ai',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER'],
    external: true,
  },
  {
    label: 'Admin',
    href: '/admin',
    icon: ShieldCheck,
    group: 'system',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
];

const GROUP_LABELS: Record<string, string> = {
  core: 'Workspace',
  engage: 'Engage',
  analytics: 'Analytics',
  ai: 'Intelligence',
  system: 'System',
};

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

  const isCollapsed = mobile ? false : collapsed;

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  }

  const { data: overdueData } = useQuery({
    queryKey: ['overdue-count'],
    queryFn: () => tasksApi.overdueCount().then((res) => res.data),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
  });
  const overdueCount = overdueData?.count ?? 0;

  const visibleItems = navItems.filter((item) => {
    if (!item.roles) return true;
    return user?.role !== undefined && item.roles.includes(user.role);
  });

  const groups = [...new Set(visibleItems.map((i) => i.group ?? 'core'))];

  return (
    <aside
      className={cn(
        'relative flex flex-col border-r transition-all duration-300',
        'border-sidebar-border bg-sidebar/70 backdrop-blur-2xl shadow-[4px_0_24px_rgba(0,0,0,0.4)] z-40',
        !mobile && 'hidden lg:flex',
        mobile && 'h-full',
        isCollapsed ? 'w-16' : 'w-64',
      )}
    >
      {/* Logo */}
      <div className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 overflow-hidden"
          onClick={onNavigate}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/20">
            <Zap className="size-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col leading-none">
              <span className="font-display text-sm font-bold tracking-tight text-sidebar-primary">
                P2-CRM
              </span>
              <span className="mt-0.5 text-[11px] font-semibold tracking-widest text-sidebar-foreground uppercase">
                AI Platform
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Nav */}
      <nav className="scrollbar-hide flex-1 overflow-y-auto px-2 py-4">
        {groups.map((group, gi) => {
          const items = visibleItems.filter((i) => (i.group ?? 'core') === group);
          if (items.length === 0) return null;

          return (
            <div key={group} className={cn(gi > 0 && 'mt-4')}>
              {!isCollapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.12em] text-sidebar-foreground opacity-60 uppercase">
                  {GROUP_LABELS[group] ?? group}
                </p>
              )}
              {isCollapsed && gi > 0 && <div className="mx-auto mb-3 h-px w-8 bg-sidebar-border" />}
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                  const Icon = item.icon;

                  const linkClasses = cn(
                    'group relative flex min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 cursor-pointer',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
                    isCollapsed && 'justify-center px-0',
                  );

                  const content = (
                    <>
                      {isActive && (
                        <span className="absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                      )}
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors',
                          isActive
                            ? 'text-sidebar-primary'
                            : 'text-sidebar-foreground group-hover:text-sidebar-accent-foreground',
                        )}
                      />
                      {!isCollapsed && (
                        <span className="flex flex-1 items-center justify-between">
                          {item.label}
                          {item.href === '/tasks' && overdueCount > 0 && (
                            <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                              {overdueCount > 9 ? '9+' : overdueCount}
                            </span>
                          )}
                        </span>
                      )}
                      {isCollapsed && item.href === '/tasks' && overdueCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 inline-flex size-3.5 items-center justify-center rounded-full bg-rose-500 text-[8px] font-bold text-white">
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
                          {content}
                        </a>
                      ) : (
                        <Link href={item.href} className={linkClasses} onClick={onNavigate}>
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      {!mobile && (
        <button
          onClick={toggleCollapsed}
          className="flex h-10 shrink-0 items-center justify-center border-t border-sidebar-border text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      )}
    </aside>
  );
}
