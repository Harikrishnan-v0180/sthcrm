'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, Users, Kanban, MapPin, ListChecks, Handshake,
  Building2, BarChart3, BookOpen, Trophy, Monitor, Phone, ShieldCheck,
  Sparkles, Megaphone, FileAudio, Zap, MessagesSquare,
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
    label: 'Channel Partners', href: '/channel-partners', icon: Handshake, group: 'engage',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER', 'TELE_CALLER', 'AUDITOR'],
  },
  {
    label: 'Projects', href: '/admin/projects', icon: Building2, group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
  {
    label: 'Reports', href: '/reports', icon: BarChart3, group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR'],
  },
  {
    label: 'Knowledge Base', href: '/knowledge-base', icon: BookOpen, group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE', 'CP_MANAGER'],
  },
  { label: 'Performance', href: '/leaderboard', icon: Trophy, group: 'analytics' },
  { label: 'Speed', href: '/speed', icon: Zap, group: 'ai' },
  { label: 'Mentor', href: '/mentor', icon: Sparkles, group: 'ai' },
  { label: 'Meeting Notes', href: '/mom', icon: FileAudio, group: 'ai' },
  { label: 'Role-Play', href: '/roleplay', icon: MessagesSquare, group: 'ai' },
  {
    label: 'War Room', href: '/war-room', icon: Monitor, group: 'ai',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER'],
    external: true,
  },
  {
    label: 'Admin', href: '/admin', icon: ShieldCheck, group: 'system',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
];

interface SidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ mobile, onNavigate }: SidebarProps = {}) {
  const pathname = usePathname();
  const { user } = useAuthStore();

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

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        'relative z-40 flex flex-col',
        !mobile && 'hidden lg:flex',
        mobile && 'h-full',
      )}
    >
      <div
        className={cn(
          'my-3 ml-3 flex flex-col rounded-[20px] border bg-sidebar shadow-[0_4px_24px_rgba(0,0,0,0.06)]',
          'w-[200px]',
          mobile && 'my-0 ml-0 h-full rounded-none border-0 shadow-none',
        )}
        style={{ borderColor: 'var(--sidebar-border)' }}
      >
        <div className="flex h-[60px] shrink-0 items-center gap-2.5 border-b px-4" style={{ borderColor: 'var(--sidebar-border)' }}>
          <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary">
              <Zap className="size-4.5 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <span className="text-sm font-semibold text-foreground">P2 CRM</span>
          </Link>
        </div>

        <nav aria-label="Navigation links" className="scrollbar-hide flex-1 overflow-y-auto px-2 py-2">
          <ul className="flex flex-col gap-0.5">
            {visibleItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              const Icon = item.icon;

              return (
                <li key={item.href}>
                  {item.external ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} aria-label={item.label}>
                      <SidebarItem Icon={Icon} label={item.label} isActive={isActive} overdueCount={item.href === '/tasks' ? overdueCount : 0} />
                    </a>
                  ) : (
                    <Link href={item.href} onClick={onNavigate} aria-label={item.label}>
                      <SidebarItem Icon={Icon} label={item.label} isActive={isActive} overdueCount={item.href === '/tasks' ? overdueCount : 0} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
}

function SidebarItem({ Icon, label, isActive, overdueCount }: { Icon: React.ElementType; label: string; isActive: boolean; overdueCount: number }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition-all duration-200',
        isActive
          ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
          : 'text-sidebar-foreground hover:bg-secondary hover:text-foreground hover:shadow-sm',
      )}
    >
      <Icon className={cn('size-[18px] shrink-0')} strokeWidth={isActive ? 2.5 : 1.5} />
      <span className="text-sm font-medium">{label}</span>
      {overdueCount > 0 && (
        <span className={cn(
          'ml-auto flex size-5 items-center justify-center rounded-full text-[10px] font-bold',
          isActive ? 'bg-primary-foreground text-primary' : 'bg-accent text-white',
        )}>
          {overdueCount > 9 ? '9+' : overdueCount}
        </span>
      )}
    </div>
  );
}
