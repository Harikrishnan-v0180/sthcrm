'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, KeyRound, LogOut, Menu, Search, User, Building2, Users } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuthStore } from '@/lib/store/auth-store';
import { leadsApi, notificationsApi, projectsApi, usersApi } from '@/lib/api/client';
import { NotificationDropdown } from '@/components/shared/notification-dropdown';

interface TopBarProps {
  onMenuToggle?: () => void;
}

export function TopBar({ onMenuToggle }: TopBarProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => notificationsApi.unreadCount().then((res) => res.data),
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: true,
  });

  const unreadCount = unreadData?.count ?? 0;

  function handleLogout() {
    logout();
    router.push('/login');
  }

  function handleNotifOpenChange(open: boolean) {
    setNotifOpen(open);
    if (open) {
      queryClient.invalidateQueries({ queryKey: ['notifications-recent'] });
    }
  }

  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-4 px-4 sm:px-6">
      <button
        onClick={onMenuToggle}
        className="flex size-11 items-center justify-center rounded-[14px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:hidden"
        aria-label="Toggle menu"
      >
        <Menu className="size-5" />
      </button>

      <div className="hidden items-center gap-2.5 lg:flex">
        <span className="flex h-2 w-2 rounded-full bg-primary" />
        <span className="text-[15px] font-semibold tracking-tight text-foreground">STH CRM</span>
      </div>

      <GlobalSearch />

      <div className="flex items-center gap-1.5">
        <Popover open={notifOpen} onOpenChange={handleNotifOpenChange}>
          <PopoverTrigger
            className="relative flex size-11 items-center justify-center rounded-[14px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="Notifications"
          >
            <Bell className="size-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto rounded-[20px] border-border bg-popover p-0 shadow-lg" sideOffset={8}>
            <NotificationDropdown onClose={() => setNotifOpen(false)} />
          </PopoverContent>
        </Popover>

        <div className="mx-2 h-5 w-px bg-border" />

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-[14px] px-2 py-1.5 transition-colors hover:bg-secondary">
            <Avatar size="default">
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden flex-col items-start leading-none sm:flex">
              <span className="text-sm font-medium text-foreground">
                {user?.fullName?.split(' ')[0]}
              </span>
              <span className="text-[10px] font-medium tracking-wide text-primary uppercase">
                {user?.role?.replace(/_/g, ' ') ?? 'User'}
              </span>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-[20px] border-border bg-popover shadow-lg">
            <div className="px-3 py-2.5">
              <p className="text-sm font-semibold text-foreground">{user?.fullName}</p>
              <p className="text-xs text-muted-foreground">{user?.email ?? user?.phone}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/profile')} className="rounded-[12px]">
              <User className="mr-2 size-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/change-password')} className="rounded-[12px]">
              <KeyRound className="mr-2 size-4" />
              Change password
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="rounded-[12px] text-destructive">
              <LogOut className="mr-2 size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const enabled = debouncedQuery.length >= 2;

  const { data: leadsResult } = useQuery({
    queryKey: ['global-search-leads', debouncedQuery],
    queryFn: () =>
      leadsApi.list({ q: debouncedQuery, page: 0, size: 8, archived: false }).then((r) => r.data),
    enabled,
    staleTime: 30 * 1000,
  });

  const { data: projectsResult } = useQuery({
    queryKey: ['global-search-projects'],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const { data: usersResult } = useQuery({
    queryKey: ['global-search-users'],
    queryFn: () => usersApi.list({ page: 0, size: 200 }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const q = debouncedQuery.toLowerCase();
  const leads = leadsResult?.content ?? [];
  const projects = enabled
    ? (projectsResult?.content ?? [])
        .filter((p) => p.name?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q))
        .slice(0, 5)
    : [];
  const users = enabled
    ? (usersResult?.content ?? [])
        .filter(
          (u) =>
            u.fullName?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.phone?.toLowerCase().includes(q),
        )
        .slice(0, 5)
    : [];

  const hasResults = leads.length > 0 || projects.length > 0 || users.length > 0;
  const showDropdown = open && enabled;

  function go(href: string) {
    setOpen(false);
    setQuery('');
    setDebouncedQuery('');
    router.push(href);
  }

  return (
    <div ref={wrapperRef} className="relative mx-auto w-full max-w-lg">
      <div className="relative">
        <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search leads, projects, team..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          className="h-11 w-full rounded-[14px] border bg-card px-3.5 pl-10 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/30 focus:shadow-sm focus:shadow-primary/10 focus:outline-none"
          style={{ borderColor: 'var(--border)' }}
        />
      </div>
      {showDropdown && (
        <div
          className="absolute top-full left-0 z-50 mt-1.5 w-full overflow-hidden rounded-[20px] border bg-popover shadow-lg"
          style={{ borderColor: 'var(--border)' }}
        >
          {!hasResults ? (
            <div className="py-8 text-center text-xs text-muted-foreground">No matches found</div>
          ) : (
            <div className="max-h-96 overflow-y-auto p-1.5">
              {leads.length > 0 && (
                <div className="px-2 pt-1.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
                  Leads
                </div>
              )}
              {leads.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => go(`/leads/${l.id}`)}
                  className="flex w-full items-start gap-2.5 rounded-[14px] px-2 py-2 text-left transition-colors hover:bg-secondary"
                >
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <User className="size-3 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">{l.fullName}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {l.phone}{l.displayId ? ` · ${l.displayId}` : ''}
                    </div>
                  </div>
                </button>
              ))}
              {projects.length > 0 && (
                <div className="mt-1 px-2 pt-1.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
                  Projects
                </div>
              )}
              {projects.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => go(`/admin/projects/${p.id}`)}
                  className="flex w-full items-start gap-2.5 rounded-[14px] px-2 py-2 text-left transition-colors hover:bg-secondary"
                >
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/10">
                    <Building2 className="size-3 text-accent" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">{p.name}</div>
                    {p.code && <div className="truncate text-xs text-muted-foreground">{p.code}</div>}
                  </div>
                </button>
              ))}
              {users.length > 0 && (
                <div className="mt-1 px-2 pt-1.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
                  Team
                </div>
              )}
              {users.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => go(`/admin/users`)}
                  className="flex w-full items-start gap-2.5 rounded-[14px] px-2 py-2 text-left transition-colors hover:bg-secondary"
                >
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-chart-3/10">
                    <Users className="size-3 text-chart-3" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">{u.fullName}</div>
                    <div className="truncate text-xs text-muted-foreground">{u.email || u.phone}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
