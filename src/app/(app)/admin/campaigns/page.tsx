'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Megaphone, ChevronLeft, ChevronRight, MoreHorizontal, Pencil } from 'lucide-react';
import { sourcesApi, campaignsApi } from '@/lib/api/client';
import type {
  CampaignResponse,
  CampaignStatus,
  SourceResponse,
  CreateCampaignRequest,
  UpdateCampaignRequest,
  ProblemDetail,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CampaignFormDrawer } from '@/components/admin/campaign-form-drawer';
import { AxiosError } from 'axios';

const PAGE_SIZE = 50;

const CAMPAIGN_STATUS_CONFIG: Record<CampaignStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-success-50 text-success-700' },
  paused: { label: 'Paused', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  completed: { label: 'Completed', className: 'bg-neutral-100 text-neutral-500' },
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatBudget(paise: number | null): string {
  if (paise === null) return '\u2014';
  const rupees = paise / 100;
  if (rupees >= 10000000) return `\u20B9${(rupees / 10000000).toFixed(2)} Cr`;
  if (rupees >= 100000) return `\u20B9${(rupees / 100000).toFixed(2)} L`;
  return `\u20B9${rupees.toLocaleString('en-IN')}`;
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();

  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignResponse | null>(null);

  // Fetch sources for filter + form
  const { data: sourcesPage } = useQuery({
    queryKey: ['sources', { page: 0, size: 200 }],
    queryFn: () => sourcesApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  const searchParams: { sourceId?: string; status?: CampaignStatus; page: number; size: number } = {
    page,
    size: PAGE_SIZE,
  };
  if (sourceFilter) searchParams.sourceId = sourceFilter;
  if (statusFilter) searchParams.status = statusFilter as CampaignStatus;

  const { data: campaignsPage, isLoading } = useQuery({
    queryKey: ['campaigns', searchParams],
    queryFn: () => campaignsApi.list(searchParams).then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateCampaignRequest) => campaignsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      setFormOpen(false);
      toast.success('Campaign created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCampaignRequest }) =>
      campaignsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      setEditingCampaign(null);
      toast.success('Campaign updated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  async function handleFormSubmit(data: CreateCampaignRequest | UpdateCampaignRequest) {
    if (editingCampaign) {
      await updateMutation.mutateAsync({ id: editingCampaign.id, data: data as UpdateCampaignRequest });
    } else {
      await createMutation.mutateAsync(data as CreateCampaignRequest);
    }
  }

  const campaigns = campaignsPage?.content ?? [];
  const totalPages = campaignsPage?.totalPages ?? 0;
  const totalElements = campaignsPage?.totalElements ?? 0;
  const sources = sourcesPage?.content ?? [];

  const hasAnyFilter = sourceFilter || statusFilter;

  function clearFilters() {
    setSourceFilter('');
    setStatusFilter('');
    setPage(0);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">Campaigns</h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">
            Manage marketing campaigns and track performance
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Add Campaign
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select
          value={sourceFilter}
          onValueChange={(val) => {
            setSourceFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {sources.map((s: SourceResponse) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(CAMPAIGN_STATUS_CONFIG).map(([value, config]) => (
              <SelectItem key={value} value={value}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasAnyFilter && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <Megaphone className="mb-3 size-12 text-neutral-400" />
          <h3 className="text-lg font-medium text-neutral-800">No campaigns found</h3>
          <p className="mt-1 max-w-xs text-sm text-neutral-600">
            {hasAnyFilter
              ? 'Try adjusting your filters to find what you are looking for.'
              : 'Get started by creating your first campaign.'}
          </p>
          {!hasAnyFilter && (
            <Button className="mt-4" onClick={() => setFormOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Campaign
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-neutral-200 bg-white">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50">
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Name
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Source
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Start Date
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    End Date
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Budget
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Target Leads
                  </TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((c: CampaignResponse) => {
                  const statusCfg = CAMPAIGN_STATUS_CONFIG[c.status];
                  return (
                    <TableRow key={c.id} className="border-b border-neutral-100">
                      <TableCell className="py-3 font-medium text-neutral-900">{c.name}</TableCell>
                      <TableCell className="py-3 text-neutral-700">{c.sourceName}</TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={statusCfg?.className}>
                          {statusCfg?.label ?? c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 text-neutral-500">
                        {formatDate(c.startDate)}
                      </TableCell>
                      <TableCell className="py-3 text-neutral-500">
                        {formatDate(c.endDate)}
                      </TableCell>
                      <TableCell className="py-3 text-neutral-700">
                        {formatBudget(c.budget)}
                      </TableCell>
                      <TableCell className="py-3 text-neutral-700">
                        {c.targetLeadCount ?? '\u2014'}
                      </TableCell>
                      <TableCell className="py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger className="flex size-8 items-center justify-center rounded-md hover:bg-neutral-100">
                            <MoreHorizontal className="size-4 text-neutral-500" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setEditingCampaign(c)}>
                              <Pencil className="mr-2 size-4" />
                              Edit
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-neutral-600">
                Showing {page * PAGE_SIZE + 1}
                {'\u2013'}
                {Math.min((page + 1) * PAGE_SIZE, totalElements)} of {totalElements} campaigns
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="mr-1 size-4" />
                  Previous
                </Button>
                <span className="text-sm text-neutral-600">
                  Page {page + 1} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="ml-1 size-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <CampaignFormDrawer
        open={formOpen || !!editingCampaign}
        onOpenChange={(open) => {
          if (!open) {
            setFormOpen(false);
            setEditingCampaign(null);
          }
        }}
        onSubmit={handleFormSubmit}
        sources={sources}
        editData={editingCampaign}
      />
    </div>
  );
}
