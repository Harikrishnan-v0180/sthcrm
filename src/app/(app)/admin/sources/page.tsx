'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Radio, ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { sourcesApi } from '@/lib/api/client';
import type {
  SourceResponse,
  SourceType,
  CreateSourceRequest,
  ProblemDetail,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SourceFormDrawer } from '@/components/admin/source-form-drawer';
import { AxiosError } from 'axios';

const PAGE_SIZE = 50;

const SOURCE_TYPE_CONFIG: Record<SourceType, { label: string; className: string }> = {
  portal: { label: 'Portal', className: 'bg-info-50 text-info-600' },
  social_media: { label: 'Social Media', className: 'bg-brand-red-100 text-brand-red-700' },
  paid_ads: { label: 'Paid Ads', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  organic: { label: 'Organic', className: 'bg-success-50 text-success-700' },
  offline: { label: 'Offline', className: 'bg-neutral-100 text-neutral-600' },
  referral: { label: 'Referral', className: 'bg-success-50 text-success-700' },
  channel_partner: { label: 'Channel Partner', className: 'bg-info-50 text-info-600' },
  other: { label: 'Other', className: 'bg-neutral-100 text-neutral-600' },
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function SourcesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);

  const { data: sourcesPage, isLoading } = useQuery({
    queryKey: ['sources', { page, size: PAGE_SIZE }],
    queryFn: () => sourcesApi.list({ page, size: PAGE_SIZE }).then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateSourceRequest) => sourcesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources'] });
      setFormOpen(false);
      toast.success('Source created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  async function handleFormSubmit(data: CreateSourceRequest) {
    await createMutation.mutateAsync(data);
  }

  function copyWebhookUrl(url: string, e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    toast.success('Webhook URL copied');
  }

  const sources = sourcesPage?.content ?? [];
  const totalPages = sourcesPage?.totalPages ?? 0;
  const totalElements = sourcesPage?.totalElements ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">Lead Sources</h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">
            Manage lead sources and webhook integrations
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Add Source
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        </div>
      ) : sources.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <Radio className="mb-3 size-12 text-neutral-400" />
          <h3 className="text-lg font-medium text-neutral-800">No sources found</h3>
          <p className="mt-1 max-w-xs text-sm text-neutral-600">
            Get started by adding your first lead source.
          </p>
          <Button className="mt-4" onClick={() => setFormOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Source
          </Button>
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
                    Type
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Active
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Webhook URL
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Created
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sources.map((source: SourceResponse) => {
                  const typeCfg = SOURCE_TYPE_CONFIG[source.type];
                  return (
                    <TableRow
                      key={source.id}
                      className="cursor-pointer border-b border-neutral-100 hover:bg-neutral-50"
                      onClick={() => router.push(`/admin/sources/${source.id}`)}
                    >
                      <TableCell className="py-3 font-medium text-neutral-900">
                        {source.name}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={typeCfg?.className}>
                          {typeCfg?.label ?? source.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge
                          variant="outline"
                          className={
                            source.isActive
                              ? 'bg-success-50 text-success-700'
                              : 'bg-neutral-100 text-neutral-500'
                          }
                        >
                          {source.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="max-w-[200px] truncate font-mono text-xs text-neutral-500">
                            {source.webhookUrl}
                          </span>
                          <button
                            onClick={(e) => copyWebhookUrl(source.webhookUrl, e)}
                            className="rounded p-0.5 text-neutral-400 hover:text-neutral-700"
                          >
                            <Copy className="size-3.5" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-neutral-500">
                        {formatDate(source.createdAt)}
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
                {Math.min((page + 1) * PAGE_SIZE, totalElements)} of {totalElements} sources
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

      <SourceFormDrawer open={formOpen} onOpenChange={setFormOpen} onSubmit={handleFormSubmit} />
    </div>
  );
}
