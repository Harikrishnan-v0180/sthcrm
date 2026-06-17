'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, KeyRound, LogOut, Menu, Search, User, Building2, Users } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
    // Was 5s — that's a request every 5 seconds across every page, all day.
    // 30s is more than fast enough for an unread badge and ~6x cheaper.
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
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '??';

  return (
    <header className="flex h-16 shrink-0 items-center gap-4 border-b border-neutral-200 bg-white px-4">
      {/* Mobile hamburger menu */}
      <button
        onClick={onMenuToggle}
        className="flex size-9 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 lg:hidden"
        aria-label="Toggle menu"
      >
        <Menu className="size-5" />
      </button>

      {/* Global search */}
      <GlobalSearch />

      {/* Right side: notifications + user */}
      <div className="flex items-center gap-2">
        {/* Notifications bell */}
        <Popover open={notifOpen} onOpenChange={handleNotifOpenChange}>
          <PopoverTrigger
            className="relative flex size-9 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
            aria-label="Notifications"
          >
            <Bell className="size-5" />
            {unreadCount > 0 && (
              <span className="bg-brand-red-600 badge-pulse absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full text-[10px] font-semibold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0" sideOffset={8}>
            <NotificationDropdown onClose={() => setNotifOpen(false)} />
          </PopoverContent>
        </Popover>

        {/* User dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md p-1 hover:bg-neutral-100">
            <Avatar size="default">
              <AvatarFallback className="bg-brand-red-100 text-brand-red-700 text-xs font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-3 py-2">
              <p className="text-sm font-medium text-neutral-900">{user?.fullName}</p>
              <p className="text-xs text-neutral-500">{user?.email ?? user?.phone}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/profile')}>
              <User className="mr-2 size-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/change-password')}>
              <KeyRound className="mr-2 size-4" />
              Change password
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="mr-2 size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/**
 * Global typeahead that searches leads (server-side via /leads?q=) and matches
 * cached projects + users client-side. Opens a popover with grouped results.
 */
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

  // Close on outside click.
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
        .filter(
          (p) =>
            p.name?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q)
        )
        .slice(0, 5)
    : [];
  const users = enabled
    ? (usersResult?.content ?? [])
        .filter(
          (u) =>
            u.fullName?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.phone?.toLowerCase().includes(q)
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
    <div ref={wrapperRef} className="relative mx-auto w-full max-w-md">
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
        <input
          type="search"
          placeholder="Search leads, projects, team..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="focus:border-brand-red-500 focus:ring-brand-red-500/20 h-9 w-full rounded-md border border-neutral-200 bg-white pr-3 pl-9 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
        />
      </div>
      {showDropdown && (
        <div className="absolute top-full left-0 z-50 mt-1 w-full overflow-hidden rounded-md border border-neutral-200 bg-white shadow-lg ring-1 ring-black/5">
          {!hasResults ? (
            <div className="py-6 text-center text-xs text-neutral-500">No matches</div>
          ) : (
            <div className="max-h-96 overflow-y-auto p-1">
              {leads.length > 0 && (
                <div className="px-2 pt-1 pb-0.5 text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">
                  Leads
                </div>
              )}
              {leads.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => go(`/leads/${l.id}`)}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100"
                >
                  <User className="mt-0.5 size-3.5 shrink-0 text-neutral-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900">
                      {l.fullName}
                    </div>
                    <div className="truncate text-xs text-neutral-500">
                      {l.phone}
                      {l.displayId ? ` · ${l.displayId}` : ''}
                    </div>
                  </div>
                </button>
              ))}
              {projects.length > 0 && (
                <div className="mt-1 px-2 pt-1 pb-0.5 text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">
                  Projects
                </div>
              )}
              {projects.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => go(`/admin/projects/${p.id}`)}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100"
                >
                  <Building2 className="mt-0.5 size-3.5 shrink-0 text-neutral-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900">{p.name}</div>
                    {p.code && <div className="truncate text-xs text-neutral-500">{p.code}</div>}
                  </div>
                </button>
              ))}
              {users.length > 0 && (
                <div className="mt-1 px-2 pt-1 pb-0.5 text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">
                  Team
                </div>
              )}
              {users.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => go(`/admin/users`)}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100"
                >
                  <Users className="mt-0.5 size-3.5 shrink-0 text-neutral-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900">
                      {u.fullName}
                    </div>
                    <div className="truncate text-xs text-neutral-500">{u.email || u.phone}</div>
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
