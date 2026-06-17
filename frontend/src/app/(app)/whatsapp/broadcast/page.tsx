'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Send,
  Users,
  Search,
  Filter,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Clock,
  Calendar,
  History,
} from 'lucide-react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { leadsApi, whatsappApi, projectsApi } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';

const BROADCAST_ROLES = new Set([
  'SUPER_ADMIN',
  'SALES_HEAD',
  'SALES_MANAGER',
]);
import type {
  LeadResponse,
  LeadStage,
  BroadcastRequest,
  BroadcastResponse,
  BroadcastStatus,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const STAGE_OPTIONS: { value: LeadStage | 'all'; label: string }[] = [
  { value: 'all', label: 'Any stage' },
  { value: 'fresh', label: 'Fresh' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'site_visit_scheduled', label: 'Site visit scheduled' },
  { value: 'site_visited', label: 'Site visited' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'booking', label: 'Booking' },
  { value: 'booked', label: 'Booked' },
];

const PAGE_SIZE = 50;

const STATUS_STYLES: Record<BroadcastStatus, string> = {
  scheduled: 'bg-amber-100 text-amber-800',
  running: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
  cancelled: 'bg-neutral-200 text-neutral-700',
};

export default function BroadcastPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const allowed = user ? BROADCAST_ROLES.has(user.role) : false;

  useEffect(() => {
    if (user && !allowed) router.replace('/whatsapp');
  }, [user, allowed, router]);

  if (!user || !allowed) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
          <MessageSquare className="size-5 text-green-600 sm:size-6" />
          WhatsApp Broadcast
        </h1>
        <p className="hidden text-sm text-neutral-500 sm:block">
          Send an approved template to many leads at once. Variables fill in per
          recipient. Opted-out leads skip automatically.
        </p>
      </div>

      <Tabs defaultValue="compose">
        <TabsList>
          <TabsTrigger value="compose">
            <Send className="mr-1.5 size-3.5" /> Compose
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-1.5 size-3.5" /> History
          </TabsTrigger>
        </TabsList>
        <TabsContent value="compose" className="mt-4">
          <Composer />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <HistoryList />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Composer() {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<LeadStage | 'all'>('all');
  const [projectId, setProjectId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [campaignName, setCampaignName] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [variables, setVariables] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [sendMode, setSendMode] = useState<'now' | 'schedule'>('now');
  const [scheduleAt, setScheduleAt] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<BroadcastResponse | null>(null);

  const { data: leadsPage, isLoading: leadsLoading } = useQuery({
    queryKey: ['broadcast-leads', { stage, projectId }],
    queryFn: () =>
      leadsApi
        .list({
          page: 0,
          size: PAGE_SIZE,
          stage: stage === 'all' ? undefined : stage,
          projectId: projectId === 'all' ? undefined : projectId,
        })
        .then((r) => r.data),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects-list'],
    queryFn: () => projectsApi.list({ size: 100 }).then((r) => r.data.content),
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: () => whatsappApi.listTemplates().then((r) => r.data),
  });

  const filteredLeads = useMemo(() => {
    const list = leadsPage?.content ?? [];
    if (!search.trim()) return list;
    const q = search.trim().toLowerCase();
    return list.filter(
      (l) =>
        l.fullName.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.displayId.toLowerCase().includes(q),
    );
  }, [leadsPage, search]);

  const allOnPageSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.has(l.id));

  function toggleLead(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllOnPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        filteredLeads.forEach((l) => next.delete(l.id));
      } else {
        filteredLeads.forEach((l) => next.add(l.id));
      }
      return next;
    });
  }

  const broadcastMutation = useMutation({
    mutationFn: (data: BroadcastRequest) =>
      whatsappApi.broadcast(data).then((r) => r.data),
    onSuccess: (data) => {
      setResult(data);
      setConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['broadcast-history'] });
      if (data.status === 'scheduled') {
        toast.success(
          `Scheduled for ${new Date(data.scheduledAt!).toLocaleString('en-IN')}`,
        );
      } else {
        toast.success(`Broadcast complete — ${data.sentCount}/${data.totalCount} delivered`);
      }
      setSelectedIds(new Set());
    },
    onError: (err: Error) => {
      setConfirmOpen(false);
      toast.error(err.message || 'Broadcast failed');
    },
  });

  function handleSend() {
    if (!campaignName.trim()) {
      toast.error('Campaign name required');
      return;
    }
    if (!templateName.trim()) {
      toast.error('Pick a template');
      return;
    }
    if (selectedIds.size === 0) {
      toast.error('Select at least one lead');
      return;
    }
    if (sendMode === 'schedule' && !scheduleAt) {
      toast.error('Pick a date and time');
      return;
    }
    setConfirmOpen(true);
  }

  function confirmSend() {
    broadcastMutation.mutate({
      name: campaignName.trim(),
      leadIds: Array.from(selectedIds),
      templateName: templateName.trim(),
      variables: variables
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      mediaUrl: mediaUrl.trim() || undefined,
      scheduledAt: sendMode === 'schedule' ? new Date(scheduleAt).toISOString() : null,
    });
  }

  const firstSelected = useMemo(() => {
    if (selectedIds.size === 0) return null;
    const firstId = selectedIds.values().next().value;
    return leadsPage?.content.find((l) => l.id === firstId) ?? null;
  }, [selectedIds, leadsPage]);

  // Detect the variable count + body preview for the currently selected template.
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.name === templateName),
    [templates, templateName]
  );
  const expectedVarCount = useMemo(() => {
    const body = selectedTemplate?.bodyText ?? '';
    const re = /\{\{\s*(\d+)\s*\}\}/g;
    let max = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body))) max = Math.max(max, Number(m[1]) || 0);
    return max;
  }, [selectedTemplate]);
  const suppliedVarCount = variables
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean).length;
  const templateBodyIsStub =
    !selectedTemplate?.bodyText ||
    selectedTemplate.bodyText.trim().endsWith('(synced from AiSensy)');

  // Minimum schedulable time = 1 minute from now, formatted for datetime-local
  const minScheduleAt = useMemo(() => {
    const d = new Date(Date.now() + 60_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours(),
    )}:${pad(d.getMinutes())}`;
  }, []);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr,420px]">
      {/* LEFT — audience picker */}
      <Card className="p-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Filter className="size-4" />
            Audience
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs">Stage</Label>
              <Select
                value={stage}
                onValueChange={(v) => v && setStage(v as LeadStage | 'all')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAGE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Project</Label>
              <Select value={projectId} onValueChange={(v) => v && setProjectId(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any project</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-neutral-400" />
                <Input
                  className="pl-7"
                  placeholder="Name, phone, ID"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
            <div className="flex items-center gap-2 text-sm">
              <Users className="size-4 text-neutral-500" />
              <span className="font-medium">{selectedIds.size}</span>
              <span className="text-neutral-500">
                selected · {filteredLeads.length} on page
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={toggleAllOnPage}>
              {allOnPageSelected ? 'Deselect all' : 'Select all on page'}
            </Button>
          </div>

          <div className="max-h-[560px] overflow-y-auto">
            {leadsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="size-5 animate-spin text-neutral-400" />
              </div>
            ) : filteredLeads.length === 0 ? (
              <p className="py-12 text-center text-sm text-neutral-500">
                No leads match the filters
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {filteredLeads.map((lead) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    checked={selectedIds.has(lead.id)}
                    onToggle={() => toggleLead(lead.id)}
                  />
                ))}
              </ul>
            )}
          </div>

          {leadsPage && leadsPage.totalElements > PAGE_SIZE && (
            <p className="text-center text-xs text-neutral-500">
              Showing first {PAGE_SIZE} of {leadsPage.totalElements} — narrow the
              filters to reach the rest.
            </p>
          )}
        </div>
      </Card>

      {/* RIGHT — composer */}
      <Card className="sticky top-4 h-fit p-4">
        <div className="space-y-3">
          <div className="text-sm font-semibold">Compose</div>

          <div className="space-y-1.5">
            <Label htmlFor="cn">Campaign name</Label>
            <Input
              id="cn"
              placeholder="June 3BHK promo"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
            />
            <p className="text-[11px] text-neutral-500">
              Internal label — shown only in your history.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Template</Label>
            <Select
              value={templateName}
              onValueChange={(v) => v && setTemplateName(v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pick an AiSensy template" />
              </SelectTrigger>
              <SelectContent>
                {templates.length === 0 ? (
                  <SelectItem value="payment_reminder">payment_reminder</SelectItem>
                ) : (
                  // Sendable first, then setup-needed. Each row gets a
                  // green ✓ or amber ⚠ so the user knows what'll work.
                  [...templates]
                    .sort((a, b) => {
                      if (a.hasLiveCampaign !== b.hasLiveCampaign) {
                        return a.hasLiveCampaign ? -1 : 1;
                      }
                      return a.name.localeCompare(b.name);
                    })
                    .map((t) => (
                      <SelectItem key={t.id} value={t.name}>
                        <span className="flex items-center gap-2">
                          <span
                            className={
                              t.hasLiveCampaign
                                ? 'inline-flex size-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-[10px]'
                                : 'inline-flex size-4 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[10px]'
                            }
                            title={
                              t.hasLiveCampaign
                                ? 'Live Campaign exists in AiSensy — sendable'
                                : 'Approved template but no Live Campaign yet — needs setup in AiSensy'
                            }
                          >
                            {t.hasLiveCampaign ? '✓' : '!'}
                          </span>
                          {t.name}
                        </span>
                      </SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
            <Input
              placeholder="…or type template name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Variables (comma-separated)</Label>
            <Input
              placeholder="{{lead.firstName}}, Visit our new launch Sun 10am"
              value={variables}
              onChange={(e) => setVariables(e.target.value)}
            />
            <p className="text-[11px] text-neutral-500">
              Each value fills the next <code>{'{{n}}'}</code> in your template.
              Use <code>{'{{lead.firstName}}'}</code>, <code>{'{{lead.displayId}}'}</code>,
              <code>{'{{lead.phone}}'}</code>, etc.
            </p>
            {selectedTemplate && !selectedTemplate.hasLiveCampaign && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
                <strong>{templateName}</strong> is approved but has no Live Campaign in
                AiSensy yet. Send will fail with &quot;Campaign does not exist&quot;.
                Create a Live Campaign with the same name in AiSensy → Manage → Campaigns first.
              </div>
            )}
            {templateName && (
              templateBodyIsStub ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
                  Body text for <strong>{templateName}</strong> isn&apos;t set yet. Go to{' '}
                  <a className="underline" href="/admin/whatsapp-templates">
                    Admin → WhatsApp Templates
                  </a>{' '}
                  and paste the body from AiSensy. Without it we can&apos;t tell how many
                  variables this template needs.
                </div>
              ) : expectedVarCount > 0 ? (
                <div
                  className={
                    suppliedVarCount === expectedVarCount
                      ? 'rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] text-emerald-700'
                      : 'rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800'
                  }
                >
                  Template <strong>{templateName}</strong> expects{' '}
                  <strong>{expectedVarCount}</strong> variable
                  {expectedVarCount === 1 ? '' : 's'}; you&apos;ve supplied{' '}
                  <strong>{suppliedVarCount}</strong>.
                </div>
              ) : (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] text-emerald-700">
                  Template <strong>{templateName}</strong> has no variables — leave this field
                  blank.
                </div>
              )
            )}
            {selectedTemplate?.bodyText && !templateBodyIsStub && (
              <div className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1.5 text-[11px]">
                <span className="text-neutral-500">Template body:</span>{' '}
                <span className="font-mono text-neutral-700">{selectedTemplate.bodyText}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Media URL (only for templates with image / video / document header)</Label>
            <Input
              placeholder="https://example.com/banner.jpg"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
            />
            <p className="text-[11px] text-neutral-500">
              Leave empty for text-only templates. AiSensy rejects the send with
              "Media URL Missing" if the template was approved with a media header
              and this is blank.
            </p>
          </div>

          {firstSelected && variables && (
            <div className="rounded-md border border-neutral-200 bg-neutral-50 p-2.5">
              <div className="text-[11px] font-medium text-neutral-500">
                Preview for {firstSelected.fullName} ({firstSelected.displayId})
              </div>
              <ul className="mt-1 space-y-0.5 text-xs">
                {variables
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean)
                  .map((v, i) => (
                    <li key={i} className="text-neutral-700">
                      {`{{${i + 1}}}`} →{' '}
                      <span className="font-medium">{interpolate(v, firstSelected)}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* Send mode */}
          <div className="space-y-1.5">
            <Label>When</Label>
            <div className="flex gap-2">
              <label
                className={`flex-1 cursor-pointer rounded-md border p-2 text-center text-xs transition ${
                  sendMode === 'now'
                    ? 'border-brand-red-500 bg-brand-red-50 text-brand-red-700'
                    : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                }`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  checked={sendMode === 'now'}
                  onChange={() => setSendMode('now')}
                />
                <Send className="mx-auto mb-1 size-4" />
                Send now
              </label>
              <label
                className={`flex-1 cursor-pointer rounded-md border p-2 text-center text-xs transition ${
                  sendMode === 'schedule'
                    ? 'border-brand-red-500 bg-brand-red-50 text-brand-red-700'
                    : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                }`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  checked={sendMode === 'schedule'}
                  onChange={() => setSendMode('schedule')}
                />
                <Calendar className="mx-auto mb-1 size-4" />
                Schedule
              </label>
            </div>
            {sendMode === 'schedule' && (
              <Input
                type="datetime-local"
                min={minScheduleAt}
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
            )}
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={handleSend}
            disabled={selectedIds.size === 0 || !templateName || !campaignName}
          >
            {sendMode === 'schedule' ? (
              <>
                <Clock className="mr-2 size-4" />
                Schedule for {selectedIds.size}{' '}
                {selectedIds.size === 1 ? 'lead' : 'leads'}
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" />
                Send to {selectedIds.size}{' '}
                {selectedIds.size === 1 ? 'lead' : 'leads'}
              </>
            )}
          </Button>

          {result && (
            <div className="space-y-1 rounded-md border border-green-200 bg-green-50 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-green-800">
                <CheckCircle2 className="size-4" />
                {result.status === 'scheduled'
                  ? `Scheduled for ${new Date(result.scheduledAt!).toLocaleString('en-IN')}`
                  : 'Broadcast complete'}
              </div>
              {result.status !== 'scheduled' && (
                <div className="text-green-700">
                  Sent <b>{result.sentCount}</b> · Skipped (opted out){' '}
                  <b>{result.skippedCount}</b> · Failed <b>{result.failedCount}</b>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {sendMode === 'schedule' ? 'Schedule broadcast?' : 'Send broadcast?'}
            </DialogTitle>
            <DialogDescription>
              This will fire the <b>{templateName}</b> template to{' '}
              <b>{selectedIds.size}</b> leads via AiSensy
              {sendMode === 'schedule' && scheduleAt
                ? ` at ${new Date(scheduleAt).toLocaleString('en-IN')}`
                : ' immediately'}
              . Opted-out leads skip automatically. There's no undo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              Each template message counts toward your Meta WABA quota. Make
              sure the template + variables look right before sending.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmSend} disabled={broadcastMutation.isPending}>
              {broadcastMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  {sendMode === 'schedule' ? 'Scheduling…' : 'Sending…'}
                </>
              ) : sendMode === 'schedule' ? (
                <>
                  <Clock className="mr-2 size-4" />
                  Schedule
                </>
              ) : (
                <>
                  <Send className="mr-2 size-4" />
                  Send now
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HistoryList() {
  const queryClient = useQueryClient();
  const { data: broadcasts = [], isLoading } = useQuery({
    queryKey: ['broadcast-history'],
    queryFn: () => whatsappApi.listBroadcasts().then((r) => r.data),
    refetchInterval: 30_000,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => whatsappApi.cancelBroadcast(id).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['broadcast-history'] });
      toast.success('Broadcast cancelled');
    },
    onError: () => toast.error('Could not cancel — it may have already started'),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (broadcasts.length === 0) {
    return (
      <Card className="p-10 text-center">
        <History className="mx-auto size-10 text-neutral-300" />
        <p className="mt-3 text-sm font-medium">No broadcasts yet</p>
        <p className="mt-1 text-xs text-neutral-500">
          Send your first broadcast from the Compose tab.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {broadcasts.map((b) => (
        <Card key={b.id} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold">{b.name}</h3>
                <Badge className={`${STATUS_STYLES[b.status]} text-[10px]`}>
                  {b.status}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-neutral-500">
                Template: <code>{b.templateName}</code>
              </p>
            </div>
            {b.status === 'scheduled' && (
              <Button
                variant="ghost"
                size="sm"
                className="text-brand-red-600 hover:bg-brand-red-50 hover:text-brand-red-700 shrink-0"
                onClick={() => {
                  if (confirm(`Cancel "${b.name}"? This stops the scheduled send.`)) {
                    cancelMutation.mutate(b.id);
                  }
                }}
                disabled={cancelMutation.isPending}
              >
                Cancel
              </Button>
            )}
          </div>
          <div className="mt-3 space-y-1 text-xs">
            {b.scheduledAt && b.status === 'scheduled' && (
              <div className="flex items-center gap-1.5 text-amber-700">
                <Clock className="size-3.5" />
                Scheduled for {new Date(b.scheduledAt).toLocaleString('en-IN')}
              </div>
            )}
            {b.completedAt && (
              <div className="text-neutral-500">
                Sent <b className="text-green-700">{b.sentCount}</b> · Skipped{' '}
                <b>{b.skippedCount}</b> · Failed{' '}
                <b className={b.failedCount > 0 ? 'text-red-700' : ''}>
                  {b.failedCount}
                </b>{' '}
                of {b.totalCount}
              </div>
            )}
            <div className="text-[11px] text-neutral-400">
              Created {new Date(b.createdAt).toLocaleString('en-IN')}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function LeadRow({
  lead,
  checked,
  onToggle,
}: {
  lead: LeadResponse;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <li
      className="flex cursor-pointer items-center gap-3 py-2.5 hover:bg-neutral-50"
      onClick={onToggle}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="size-4 cursor-pointer rounded border-neutral-300 text-brand-red-600 focus:ring-brand-red-500"
        onClick={(e) => e.stopPropagation()}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{lead.fullName}</span>
          <span className="text-xs text-neutral-500">{lead.displayId}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <span>{lead.phone}</span>
          <Badge variant="outline" className="text-[10px]">
            {lead.currentStage}
          </Badge>
        </div>
      </div>
    </li>
  );
}

function interpolate(raw: string, lead: LeadResponse): string {
  const name = lead.fullName ?? '';
  const first = name.split(/\s+/)[0] ?? '';
  return raw
    .replace(/\{\{lead\.name\}\}/g, name)
    .replace(/\{\{lead\.firstName\}\}/g, first)
    .replace(/\{\{lead\.phone\}\}/g, lead.phone ?? '')
    .replace(/\{\{lead\.email\}\}/g, lead.email ?? '')
    .replace(/\{\{lead\.displayId\}\}/g, lead.displayId ?? '');
}
