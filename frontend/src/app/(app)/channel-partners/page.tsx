'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AxiosError } from 'axios';
import { Plus, Search, Building2 } from 'lucide-react';
import { channelPartnersApi } from '@/lib/api/client';
import type {
  ChannelPartnerResponse,
  CPStatus,
  ProblemDetail,
} from '@/lib/api/types';
import { CPCard } from '@/components/channel-partners/cp-card';
import { CPFormDrawer } from '@/components/channel-partners/cp-form-drawer';
import { CP_STATUS_CONFIG } from '@/components/channel-partners/cp-config';
import { ArchivedSection } from '@/components/shared/archived-section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  ...Object.entries(CP_STATUS_CONFIG).map(([value, config]) => ({
    value,
    label: config.label,
  })),
];

export default function ChannelPartnersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [archivedOpen, setArchivedOpen] = useState(false);

  const status = statusFilter === 'all' ? undefined : (statusFilter as CPStatus);

  const { data, isLoading } = useQuery({
    queryKey: ['channel-partners', { status, search: search || undefined, page, size: 20 }],
    queryFn: () =>
      channelPartnersApi
        .list({ status, search: search || undefined, archived: false, page, size: 20 })
        .then((res) => res.data),
  });

  const { data: archivedData } = useQuery({
    queryKey: ['channel-partners-archived'],
    queryFn: () =>
      channelPartnersApi
        .list({ archived: true, page: 0, size: 100 })
        .then((res) => res.data),
    enabled: archivedOpen,
  });

  const archiveMutation = useMutation({
    mutationFn: (cp: ChannelPartnerResponse) =>
      cp.archivedAt ? channelPartnersApi.unarchive(cp.id) : channelPartnersApi.archive(cp.id),
    onSuccess: (_resp, cp) => {
      queryClient.invalidateQueries({ queryKey: ['channel-partners'] });
      queryClient.invalidateQueries({ queryKey: ['channel-partners-archived'] });
      toast.success(cp.archivedAt ? `"${cp.name}" restored` : `"${cp.name}" archived`);
    },
    onError: (error) => {
      const axiosError = error as AxiosError<ProblemDetail>;
      toast.error(axiosError.response?.data?.detail ?? 'Failed to archive partner');
    },
  });

  const partners = data?.content ?? [];
  const archivedPartners = archivedData?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Channel Partners</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage channel partners and commission structures.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
          <Plus className="mr-2 size-4" />
          Add Channel Partner
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="relative w-full sm:max-w-sm sm:flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, company, phone..."
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(val) => {
            if (val) setStatusFilter(val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(search || statusFilter !== 'all') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setPage(0);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-foreground" />
        </div>
      ) : partners.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16">
          <Building2 className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">No channel partners found</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {search || status ? 'Try adjusting your filters.' : 'Add your first channel partner.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {partners.map((cp) => (
            <CPCard
              key={cp.id}
              cp={cp}
              onArchive={(p) => archiveMutation.mutate(p)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {page + 1} of {totalPages} ({data?.totalElements ?? 0} total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={page + 1 >= totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Archived partners — controlled so the fetch only fires on expand */}
      <ArchivedSection
        open={archivedOpen}
        onOpenChange={setArchivedOpen}
        items={archivedPartners}
        renderItem={(cp) => (
          <>
            <p className="truncate text-sm font-medium text-foreground">{cp.name}</p>
            {cp.companyName && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{cp.companyName}</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">{cp.phone}</p>
          </>
        )}
        onItemClick={(cp) => router.push(`/channel-partners/${cp.id}`)}
        onRestore={(cp) => archiveMutation.mutate(cp)}
      />

      <CPFormDrawer open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
