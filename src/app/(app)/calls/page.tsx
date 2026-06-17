'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Phone,
  Search,
  Loader2,
  Users as UsersIcon,
  Handshake,
  UserCircle2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  leadsApi,
  channelPartnersApi,
  usersApi,
  telephonyApi,
} from '@/lib/api/client';
import type {
  CallContactType,
  CallLogResponse,
  ChannelPartnerResponse,
  LeadResponse,
  UserResponse,
} from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CallCard } from '@/components/telephony/call-card';
import { DialPad } from '@/components/telephony/dial-pad';
import { UploadRecordingCard } from '@/components/telephony/upload-recording-card';
import { cn } from '@/lib/utils';

interface UnifiedContact {
  id: string;
  type: CallContactType;
  name: string;
  phone: string;
  subtitle: string;
  /** Lead-only — used to route to the lead detail when needed. */
  leadId?: string;
}

type FilterTab = 'all' | 'leads' | 'channel_partners' | 'team';

const TAB_LABELS: Record<FilterTab, string> = {
  all: 'All',
  leads: 'Leads',
  channel_partners: 'Channel Partners',
  team: 'Team',
};

const CONTACT_TYPE_BADGE: Record<CallContactType, { label: string; className: string }> = {
  lead: { label: 'Lead', className: 'bg-blue-50 text-blue-700' },
  channel_partner: { label: 'CP', className: 'bg-amber-50 text-amber-700' },
  user: { label: 'Team', className: 'bg-emerald-50 text-emerald-700' },
};

function formatPhone(phone: string): string {
  if (!phone) return '—';
  // +91XXXXXXXXXX → +91 XXXXX XXXXX
  if (phone.startsWith('+91') && phone.length === 13) {
    return `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`;
  }
  return phone;
}

function formatRelative(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const now = Date.now();
  const diff = now - d.getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function CallsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  // ── Fetch each contact source ────────────────────────────────────────
  // We accept fewer-than-real counts (size=200) for v1. Pagination across
  // a unified list is a future improvement.
  const { data: leadsPage, isLoading: leadsLoading } = useQuery({
    queryKey: ['calls-leads', { page: 0, size: 200 }],
    queryFn: () => leadsApi.list({ page: 0, size: 200, archived: false }).then((r) => r.data),
  });

  const { data: cpsPage, isLoading: cpsLoading } = useQuery({
    queryKey: ['calls-cps', { page: 0, size: 200 }],
    queryFn: () =>
      channelPartnersApi.list({ page: 0, size: 200, archived: false }).then((r) => r.data),
  });

  const { data: usersPage, isLoading: usersLoading } = useQuery({
    queryKey: ['calls-users', { page: 0, size: 200 }],
    queryFn: () =>
      usersApi.list({ page: 0, size: 200, status: 'active' }).then((r) => r.data),
  });

  // ── Build the unified list ───────────────────────────────────────────
  const contacts: UnifiedContact[] = useMemo(() => {
    const list: UnifiedContact[] = [];

    if (tab === 'all' || tab === 'leads') {
      for (const l of leadsPage?.content ?? ([] as LeadResponse[])) {
        if (!l.phone) continue;
        list.push({
          id: `lead-${l.id}`,
          type: 'lead',
          name: l.fullName,
          phone: l.phone,
          subtitle: `${l.displayId}${l.source ? ` · ${l.source}` : ''}`,
          leadId: l.id,
        });
      }
    }
    if (tab === 'all' || tab === 'channel_partners') {
      for (const c of cpsPage?.content ?? ([] as ChannelPartnerResponse[])) {
        if (!c.phone) continue;
        list.push({
          id: `cp-${c.id}`,
          type: 'channel_partner',
          name: c.name,
          phone: c.phone,
          subtitle: c.companyName ?? 'Channel Partner',
        });
      }
    }
    if (tab === 'all' || tab === 'team') {
      for (const u of usersPage?.content ?? ([] as UserResponse[])) {
        if (!u.phone) continue;
        list.push({
          id: `user-${u.id}`,
          type: 'user',
          name: u.fullName,
          phone: u.phone,
          subtitle: u.role.replace(/_/g, ' ').toLowerCase(),
        });
      }
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      return list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q),
      );
    }

    return list;
  }, [leadsPage, cpsPage, usersPage, tab, search]);

  // ── Recent calls (right panel) ───────────────────────────────────────
  const { data: callsPage, isLoading: callsLoading } = useQuery({
    queryKey: ['calls-recent', { page: 0, size: 30 }],
    queryFn: () => telephonyApi.list({ page: 0, size: 30 }).then((r) => r.data),
    refetchInterval: 8 * 1000, // active calls update ~every 8s
  });

  // ── Call mutation ────────────────────────────────────────────────────
  const callMutation = useMutation({
    mutationFn: (contact: UnifiedContact) =>
      telephonyApi.clickToCall({
        leadId: contact.leadId,
        contactType: contact.type,
        contactId: contact.id.split('-').slice(1).join('-'),
        contactName: contact.name,
        customerPhone: contact.phone,
      }),
    onMutate: (contact) => {
      toast.loading(`Calling ${contact.name}…`, { id: 'calling' });
      // Also hand off to the device dialer so the rep can talk on this phone.
      if (contact.phone) window.location.href = `tel:${contact.phone}`;
    },
    onSuccess: (_resp, contact) => {
      toast.success(`Call started to ${contact.name}`, { id: 'calling' });
      queryClient.invalidateQueries({ queryKey: ['calls-recent'] });
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error), { id: 'calling' });
    },
  });

  const isInitialLoading = leadsLoading && cpsLoading && usersLoading;
  const recentCalls = callsPage?.content ?? [];

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-semibold text-neutral-900">
            <Phone className="text-brand-red-600 size-6" />
            Calls
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Dial any contact — leads, channel partners, or team. Every call is
            logged and recorded.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            queryClient.invalidateQueries({ queryKey: ['calls-recent'] })
          }
        >
          <RefreshCw className="mr-1.5 size-3.5" />
          Refresh
        </Button>
      </div>

      {/* Dial pad + Upload row — collapses below md */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DialPad
          contacts={contacts}
          onCallPlaced={() =>
            queryClient.invalidateQueries({ queryKey: ['calls-recent'] })
          }
        />
        <UploadRecordingCard
          onUploaded={() =>
            queryClient.invalidateQueries({ queryKey: ['calls-recent'] })
          }
        />
      </div>

      {/* Body: two-column */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* ── Left: contact list ─────────────────────────────────── */}
        <section className="flex h-[640px] flex-col rounded-lg border border-neutral-200 bg-white lg:col-span-3">
          {/* Filter strip */}
          <div className="border-b border-neutral-200 p-3">
            <div className="relative mb-3">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                type="search"
                placeholder="Search by name, phone, or company…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Tabs value={tab} onValueChange={(v) => setTab(v as FilterTab)}>
              <TabsList className="w-full">
                {(['all', 'leads', 'channel_partners', 'team'] as FilterTab[]).map((t) => (
                  <TabsTrigger key={t} value={t} className="flex-1">
                    {TAB_LABELS[t]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Contact list */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isInitialLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="size-6 animate-spin text-neutral-400" />
              </div>
            ) : contacts.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center text-center">
                <UsersIcon className="mb-3 size-10 text-neutral-300" />
                <p className="text-sm font-medium text-neutral-700">
                  No contacts match this search.
                </p>
                {search && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSearch('')}
                    className="mt-2"
                  >
                    Clear search
                  </Button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {contacts.map((contact) => {
                  const badge = CONTACT_TYPE_BADGE[contact.type];
                  const ContactIcon =
                    contact.type === 'lead'
                      ? UserCircle2
                      : contact.type === 'channel_partner'
                        ? Handshake
                        : Sparkles;
                  return (
                    <li
                      key={contact.id}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50"
                    >
                      <div
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-100',
                          contact.type === 'lead' && 'bg-blue-50',
                          contact.type === 'channel_partner' && 'bg-amber-50',
                          contact.type === 'user' && 'bg-emerald-50',
                        )}
                      >
                        <ContactIcon
                          className={cn(
                            'size-4',
                            contact.type === 'lead' && 'text-blue-600',
                            contact.type === 'channel_partner' && 'text-amber-600',
                            contact.type === 'user' && 'text-emerald-600',
                          )}
                        />
                      </div>
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => {
                          if (contact.type === 'lead' && contact.leadId) {
                            router.push(`/leads/${contact.leadId}`);
                          }
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-neutral-900">
                            {contact.name}
                          </p>
                          <Badge variant="outline" className={cn('text-[10px]', badge.className)}>
                            {badge.label}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-neutral-500">
                          {formatPhone(contact.phone)} &middot; {contact.subtitle}
                        </p>
                      </button>
                      <Button
                        size="sm"
                        onClick={() => callMutation.mutate(contact)}
                        disabled={callMutation.isPending}
                      >
                        {callMutation.isPending && callMutation.variables?.id === contact.id ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Phone className="mr-1.5 size-3.5" />
                        )}
                        Call
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-neutral-200 px-4 py-2 text-xs text-neutral-500">
            {contacts.length} contact{contacts.length === 1 ? '' : 's'}
          </div>
        </section>

        {/* ── Right: recent calls ─────────────────────────────────── */}
        <section className="flex h-[640px] flex-col rounded-lg border border-neutral-200 bg-white lg:col-span-2">
          <div className="border-b border-neutral-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-neutral-900">Recent calls</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Refreshes every 8 seconds. Tap a recording to play.
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {callsLoading && recentCalls.length === 0 ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="size-5 animate-spin text-neutral-400" />
              </div>
            ) : recentCalls.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center text-center">
                <Phone className="mb-2 size-8 text-neutral-300" />
                <p className="text-sm font-medium text-neutral-700">No calls yet</p>
                <p className="mt-1 text-xs text-neutral-500">
                  Click <span className="font-medium">Call</span> on any contact to start.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentCalls.map((call: CallLogResponse) => (
                  <RecentCallRow key={call.id} call={call} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function RecentCallRow({ call }: { call: CallLogResponse }) {
  const displayName = call.contactName ?? call.leadName ?? call.customerPhone;
  const badge = call.contactType ? CONTACT_TYPE_BADGE[call.contactType] : null;

  return (
    <div className="rounded-md border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-neutral-900">{displayName}</p>
            {badge && (
              <Badge variant="outline" className={cn('text-[10px]', badge.className)}>
                {badge.label}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-neutral-500">
            {formatPhone(call.customerPhone)} &middot; {formatRelative(call.initiatedAt)}
          </p>
        </div>
        <CallStatusBadge status={call.status} />
      </div>
      {/* The shared CallCard handles recording playback, AI analysis, etc. */}
      <CallCard call={call} />
    </div>
  );
}

function CallStatusBadge({ status }: { status: CallLogResponse['status'] }) {
  const config: Record<string, string> = {
    initiated: 'border-neutral-300 bg-neutral-50 text-neutral-600',
    ringing: 'border-amber-300 bg-amber-50 text-amber-700',
    connected: 'border-green-300 bg-green-50 text-green-700',
    completed: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    busy: 'border-orange-300 bg-orange-50 text-orange-700',
    no_answer: 'border-neutral-300 bg-neutral-50 text-neutral-600',
    failed: 'border-red-300 bg-red-50 text-red-700',
    not_connected: 'border-red-300 bg-red-50 text-red-700',
  };
  return (
    <Badge variant="outline" className={cn('shrink-0 text-[10px] uppercase', config[status])}>
      {status.replace(/_/g, ' ')}
    </Badge>
  );
}
