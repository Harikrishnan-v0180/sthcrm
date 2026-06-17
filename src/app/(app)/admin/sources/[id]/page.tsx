'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Radio,
  Copy,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Power,
  PowerOff,
  MoreHorizontal,
  Pencil,
} from 'lucide-react';
import { sourcesApi, campaignsApi } from '@/lib/api/client';
import type {
  SourceResponse,
  SourceType,
  CampaignResponse,
  CampaignStatus,
  CreateCampaignRequest,
  UpdateCampaignRequest,
  ProblemDetail,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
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
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { AxiosError } from 'axios';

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

export default function SourceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const sourceId = params.id as string;

  const { data: source, isLoading } = useQuery({
    queryKey: ['source', sourceId],
    queryFn: () => sourcesApi.get(sourceId).then((res) => res.data),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: () =>
      sourcesApi.update(sourceId, { isActive: !source?.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['source', sourceId] });
      queryClient.invalidateQueries({ queryKey: ['sources'] });
      toast.success(source?.isActive ? 'Source deactivated' : 'Source activated');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!source) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <Radio className="mb-3 size-12 text-neutral-400" />
        <h3 className="text-lg font-medium text-neutral-800">Source not found</h3>
      </div>
    );
  }

  const typeCfg = SOURCE_TYPE_CONFIG[source.type];

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Lead Sources', href: '/admin/sources' },
            { label: source.name },
          ]}
          className="mb-3"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-semibold text-neutral-900">{source.name}</h1>
            <Badge variant="outline" className={typeCfg.className}>
              {typeCfg.label}
            </Badge>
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
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleActiveMutation.mutate()}
            disabled={toggleActiveMutation.isPending}
          >
            {source.isActive ? (
              <>
                <PowerOff className="mr-1.5 size-3.5" />
                Deactivate
              </>
            ) : (
              <>
                <Power className="mr-1.5 size-3.5" />
                Activate
              </>
            )}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="field-mapping">Field Mapping</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab source={source} />
        </TabsContent>
        <TabsContent value="field-mapping">
          <FieldMappingTab source={source} />
        </TabsContent>
        <TabsContent value="campaigns">
          <CampaignsTab source={source} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OverviewTab({ source }: { source: SourceResponse }) {
  const queryClient = useQueryClient();

  const regenerateMutation = useMutation({
    mutationFn: () => sourcesApi.regenerateToken(source.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['source', source.id] });
      toast.success('Webhook token regenerated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function copyWebhookUrl() {
    navigator.clipboard.writeText(source.webhookUrl);
    toast.success('Webhook URL copied');
  }

  const ASSIGNEE_RULE_LABELS: Record<string, string> = {
    round_robin: 'Round Robin',
    manager_choice: 'Manager Choice',
    specific_user: 'Specific User',
  };

  return (
    <div className="space-y-4">
      <div className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-4 rounded-lg border border-neutral-200 bg-white p-6">
        <OverviewField label="Name" value={source.name} />
        <OverviewField label="Type" value={SOURCE_TYPE_CONFIG[source.type]?.label ?? source.type} />
        <OverviewField label="Active" value={source.isActive ? 'Yes' : 'No'} />
        <OverviewField
          label="Assignee Rule"
          value={ASSIGNEE_RULE_LABELS[source.defaultAssigneeRule] ?? source.defaultAssigneeRule}
        />
        <div className="col-span-2">
          <p className="text-xs font-medium text-neutral-500">Webhook URL</p>
          <div className="mt-0.5 flex items-center gap-2">
            <code className="max-w-lg truncate rounded bg-neutral-50 px-2 py-1 text-xs text-neutral-700">
              {source.webhookUrl}
            </code>
            <button
              onClick={copyWebhookUrl}
              className="rounded p-1 text-neutral-400 hover:text-neutral-700"
            >
              <Copy className="size-4" />
            </button>
          </div>
        </div>
        <OverviewField label="Created" value={formatDate(source.createdAt)} />
        <OverviewField label="Updated" value={formatDate(source.updatedAt)} />
      </div>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => regenerateMutation.mutate()}
        disabled={regenerateMutation.isPending}
      >
        <RefreshCw className="mr-1.5 size-4" />
        Regenerate Token
      </Button>
    </div>
  );
}

function OverviewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-neutral-500">{label}</p>
      <p className="mt-0.5 text-sm text-neutral-900">{value}</p>
    </div>
  );
}

function FieldMappingTab({ source }: { source: SourceResponse }) {
  const queryClient = useQueryClient();
  const [mappingJson, setMappingJson] = useState(
    source.fieldMappingJson ?? '{"fullName": "name", "phone": "phone", "email": "email"}',
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: () => sourcesApi.update(source.id, { fieldMappingJson: mappingJson }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['source', source.id] });
      toast.success('Field mapping saved');
      setJsonError(null);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleSave() {
    try {
      JSON.parse(mappingJson);
      setJsonError(null);
      saveMutation.mutate();
    } catch {
      setJsonError('Invalid JSON. Please check your syntax.');
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="rounded-lg border border-neutral-200 bg-white p-6">
        <p className="mb-3 text-sm text-neutral-600">
          Map your CRM fields to the keys in the incoming webhook JSON payload. Format:{' '}
          <code className="rounded bg-neutral-50 px-1 text-xs">
            {`{"fullName": "name", "phone": "mobile", "email": "email_id"}`}
          </code>
        </p>
        <textarea
          className="focus:border-brand-red-500 focus:ring-brand-red-500/20 min-h-[200px] w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 font-mono text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
          value={mappingJson}
          onChange={(e) => setMappingJson(e.target.value)}
        />
        {jsonError && <p className="mt-1 text-xs text-red-600">{jsonError}</p>}
      </div>
      <Button onClick={handleSave} disabled={saveMutation.isPending}>
        Save Mapping
      </Button>
    </div>
  );
}

function CampaignsTab({ source }: { source: SourceResponse }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignResponse | null>(null);

  const { data: campaignsPage, isLoading } = useQuery({
    queryKey: ['campaigns', { sourceId: source.id, page, size: 50 }],
    queryFn: () =>
      campaignsApi.list({ sourceId: source.id, page, size: 50 }).then((res) => res.data),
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-neutral-900">Campaigns</h2>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="mr-1.5 size-4" />
          Add Campaign
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
          <p className="text-sm text-neutral-600">No campaigns yet.</p>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => setFormOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Add Campaign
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
                Showing {page * 50 + 1}
                {'\u2013'}
                {Math.min((page + 1) * 50, totalElements)} of {totalElements} campaigns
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
        sources={[source]}
        editData={editingCampaign}
        defaultSourceId={source.id}
      />
    </div>
  );
}
