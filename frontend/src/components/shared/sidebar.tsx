'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, Users, Kanban, MapPin, ListChecks, Handshake,
  Building2, BarChart3, BookOpen, Trophy, Monitor, Phone, ShieldCheck,
  Sparkles, Megaphone, FileAudio, Zap, MessagesSquare, ChevronDown, ChevronUp,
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
  { label: 'Dashboard',        href: '/dashboard',        icon: LayoutDashboard, group: 'core' },
  { label: 'Leads',            href: '/leads',            icon: Users,           group: 'core' },
  { label: 'Pipeline',         href: '/pipeline',         icon: Kanban,          group: 'core' },
  { label: 'Site Visits',      href: '/visits',           icon: MapPin,          group: 'core' },
  { label: 'Tasks',            href: '/tasks',            icon: ListChecks,      group: 'core' },
  { label: 'Calls',            href: '/calls',            icon: Phone,           group: 'engage' },
  { label: 'WhatsApp',         href: '/whatsapp',         icon: Megaphone,       group: 'engage' },
  {
    label: 'Channel Partners', href: '/channel-partners', icon: Handshake,       group: 'engage',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'CP_MANAGER', 'TELE_CALLER', 'AUDITOR'],
  },
  {
    label: 'Projects',         href: '/admin/projects',   icon: Building2,       group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
  {
    label: 'Reports',          href: '/reports',          icon: BarChart3,       group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'AUDITOR'],
  },
  {
    label: 'Knowledge Base',   href: '/knowledge-base',   icon: BookOpen,        group: 'analytics',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE', 'CP_MANAGER'],
  },
  { label: 'Performance',      href: '/leaderboard',      icon: Trophy,          group: 'analytics' },
  { label: 'Speed',            href: '/speed',            icon: Zap,             group: 'ai' },
  { label: 'Mentor',           href: '/mentor',           icon: Sparkles,        group: 'ai' },
  { label: 'Meeting Notes',    href: '/mom',              icon: FileAudio,       group: 'ai' },
  { label: 'Role-Play',        href: '/roleplay',         icon: MessagesSquare,  group: 'ai' },
  {
    label: 'War Room',         href: '/war-room',         icon: Monitor,         group: 'ai',
    roles: ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER'],
    external: true,
  },
  {
    label: 'Admin',            href: '/admin',            icon: ShieldCheck,     group: 'system',
    roles: ['SUPER_ADMIN', 'SALES_HEAD'],
  },
];

interface SidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Sidebar({ mobile, onNavigate }: SidebarProps = {}) {
  const pathname  = usePathname();
  const { user }  = useAuthStore();
  const navRef    = useRef<HTMLElement>(null);
  const [canScrollUp,   setCanScrollUp]   = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const { data: overdueData } = useQuery({
    queryKey:       ['overdue-count'],
    queryFn:        () => tasksApi.overdueCount().then((res) => res.data),
    refetchInterval: 5 * 60 * 1000,
    staleTime:       60 * 1000,
  });
  const overdueCount = overdueData?.count ?? 0;

  const visibleItems = navItems.filter((item) => {
    if (!item.roles) return true;
    return user?.role !== undefined && item.roles.includes(user.role);
  });

  const updateScrollState = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    const threshold = 4;
    setCanScrollUp(el.scrollTop > threshold);
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - threshold);
  }, []);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      ro.disconnect();
    };
  }, [updateScrollState, visibleItems.length]);

  // Scroll active item into view whenever the route changes
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector('[data-active="true"]');
    if (active) {
      active.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    }
  }, [pathname]);

  const scrollBy = useCallback((amount: number) => {
    navRef.current?.scrollBy({ top: amount, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }, []);

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        'z-40 flex flex-col overflow-hidden',
        !mobile && 'hidden lg:flex h-dvh',
        mobile  && 'h-full',
      )}
    >
      {/* Rounded sidebar card */}
      <div
        className={cn(
          'my-3 ml-3 flex flex-1 flex-col overflow-hidden rounded-[20px] border bg-sidebar shadow-[0_4px_24px_rgba(0,0,0,0.06)]',
          'w-[200px]',
          mobile && 'my-0 ml-0 w-full rounded-none border-0 shadow-none',
        )}
        style={{ borderColor: 'var(--sidebar-border)' }}
      >
        {/* ── Fixed header ───────────────────────────────────────── */}
        <div
          className="flex h-[60px] shrink-0 items-center gap-2.5 border-b px-4"
          style={{ borderColor: 'var(--sidebar-border)' }}
        >
          <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary">
              <Zap className="size-4.5 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <span className="text-sm font-semibold text-foreground">P2 CRM</span>
          </Link>
        </div>

        {/* ── Scrollable nav + controls ───────────────────────────── */}
        <div className="relative min-h-0 flex-1">
          <nav
            ref={navRef}
            aria-label="Navigation links"
            className="sidebar-scrollbar h-full overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-2 pb-14"
          >
            <ul className="flex flex-col gap-0.5">
              {visibleItems.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                const Icon     = item.icon;

                return (
                  <li key={item.href}>
                    {item.external ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onNavigate}
                        aria-label={item.label}
                        data-active={isActive}
                      >
                        <SidebarItem Icon={Icon} label={item.label} isActive={isActive} overdueCount={item.href === '/tasks' ? overdueCount : 0} />
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-label={item.label}
                        data-active={isActive}
                      >
                        <SidebarItem Icon={Icon} label={item.label} isActive={isActive} overdueCount={item.href === '/tasks' ? overdueCount : 0} />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Top gradient + scroll-up button */}
          {canScrollUp && (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-sidebar to-transparent" />
              <button
                type="button"
                aria-label="Scroll sidebar up"
                title="Show previous menu items"
                onClick={() => scrollBy(-260)}
                className="absolute top-2 left-1/2 z-20 flex size-7 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md transition hover:border-violet-300 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <ChevronUp className="size-3.5 text-slate-600" />
              </button>
            </>
          )}

          {/* Bottom gradient + scroll-down button */}
          {canScrollDown && (
            <>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-12 bg-gradient-to-t from-sidebar to-transparent" />
              <button
                type="button"
                aria-label="Scroll sidebar down"
                title="Show more menu items"
                onClick={() => scrollBy(260)}
                className="absolute bottom-2 left-1/2 z-20 flex size-7 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md transition hover:border-violet-300 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <ChevronDown className="size-3.5 text-slate-600" />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

function SidebarItem({
  Icon, label, isActive, overdueCount,
}: {
  Icon: React.ElementType;
  label: string;
  isActive: boolean;
  overdueCount: number;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition-all duration-200',
        isActive
          ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
          : 'text-sidebar-foreground hover:bg-secondary hover:text-foreground hover:shadow-sm',
      )}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={isActive ? 2.5 : 1.5} />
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
