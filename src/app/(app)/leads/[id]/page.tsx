'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  StickyNote,
  Plus,
  Users,
  Copy,
  ClipboardList,
  TrendingUp,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  MousePointer,
  Clock,
  Filter,
  BookOpen,
  Pencil,
  Archive,
  ArchiveRestore,
  Mic,
} from 'lucide-react';
import {
  leadsApi,
  projectsApi,
  usersApi,
  visitsApi,
  tasksApi,
  channelPartnersApi,
  telephonyApi,
  whatsappApi,
  emailApi,
} from '@/lib/api/client';
import type {
  LeadDetailResponse,
  LeadStage,
  LeadNoteResponse,
  TimelineEntryResponse,
  AssignLeadRequest,
  UpdateLeadRequest,
  ProjectResponse,
  UserResponse,
  SiteVisitResponse,
  TaskResponse,
  CallLogResponse,
  CallDisposition,
  WhatsAppMessageResponse,
  EmailResponse,
  LeadScoreResponse,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AddNoteDialog } from '@/components/leads/add-note-dialog';
import { LeadFormDrawer } from '@/components/leads/lead-form-drawer';
import { ReassignDialog } from '@/components/leads/reassign-dialog';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { MeetingRecorder } from '@/components/leads/meeting-recorder';
import { ScheduleVisitDrawer } from '@/components/visits/schedule-visit-drawer';
import { VisitCard } from '@/components/visits/visit-card';
import { VISIT_STATUS_CONFIG } from '@/components/visits/visit-config';
import { TaskCard } from '@/components/tasks/task-card';
import { CreateTaskDrawer } from '@/components/tasks/create-task-drawer';
import { CompleteTaskDrawer } from '@/components/tasks/complete-task-drawer';
import { CallCard } from '@/components/telephony/call-card';
import { DispositionDialog } from '@/components/telephony/disposition-dialog';
import { UploadRecordingDialog } from '@/components/telephony/upload-recording-dialog';
import { MessageBubble } from '@/components/whatsapp/message-bubble';
import { SendMessageDialog } from '@/components/whatsapp/send-message-dialog';
import { EmailCard } from '@/components/email/email-card';
import { SendEmailDialog } from '@/components/email/send-email-dialog';
import { KbChatDrawer } from '@/components/kb/kb-chat-drawer';
import { ScoreHistoryChart } from '@/components/leads/score-history-chart';
import { ScoreFactors } from '@/components/leads/score-factors';
import {
  STAGE_CONFIG,
  TEMPERATURE_CONFIG,
  formatDateTime,
  formatDate,
  formatBudget,
  extractErrorMessage,
} from '@/components/leads/lead-config';

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const leadId = params.id as string;

  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [reassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [scheduleVisitOpen, setScheduleVisitOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [sendWhatsAppOpen, setSendWhatsAppOpen] = useState(false);
  const [sendEmailOpen, setSendEmailOpen] = useState(false);
  const [kbChatOpen, setKbChatOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [meetingRecorderOpen, setMeetingRecorderOpen] = useState(false);

  // Fetch lead
  const { data: lead, isLoading } = useQuery({
    queryKey: ['lead', leadId],
    queryFn: () => leadsApi.get(leadId).then((res) => res.data),
  });

  // Fetch timeline
  const { data: timeline = [] } = useQuery({
    queryKey: ['lead-timeline', leadId],
    queryFn: () => leadsApi.timeline(leadId).then((res) => res.data),
  });

  // Fetch projects for resolving names
  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  // Fetch users for resolving names
  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200, status: 'active' }],
    queryFn: () => usersApi.list({ page: 0, size: 200, status: 'active' }).then((res) => res.data),
  });

  // Fetch active channel partners for dropdown
  const { data: activeCPs = [] } = useQuery({
    queryKey: ['channel-partners-active'],
    queryFn: () => channelPartnersApi.listActive().then((res) => res.data),
  });

  const users = usersPage?.content ?? [];
  const projects = projectsPage?.content ?? [];

  // Mutations
  const updateMutation = useMutation({
    mutationFn: (data: UpdateLeadRequest) => leadsApi.update(leadId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: (noteText: string) => leadsApi.addNote(leadId, { noteText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      toast.success('Note added');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const assignMutation = useMutation({
    mutationFn: (data: AssignLeadRequest) => leadsApi.assign(leadId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast.success('Lead reassigned');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () =>
      lead?.archivedAt ? leadsApi.unarchive(leadId) : leadsApi.archive(leadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leads-archived'] });
      setArchiveConfirmOpen(false);
      toast.success(lead?.archivedAt ? 'Lead restored' : 'Lead archived');
      if (!lead?.archivedAt) router.push('/leads');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  const clickToCallMutation = useMutation({
    mutationFn: () => {
      if (!lead) throw new Error('Lead not found');
      return telephonyApi.clickToCall({
        leadId,
        customerPhone: lead.phone,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['lead-calls', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
      toast.success(res.data.message ?? 'Call initiated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function getUserName(userId: string | null): string {
    if (!userId) return '\u2014';
    const user = users.find((u: UserResponse) => u.id === userId);
    return user?.fullName ?? '\u2014';
  }

  function getProjectName(projectId: string | null): string {
    if (!projectId) return '\u2014';
    const project = projects.find((p: ProjectResponse) => p.id === projectId);
    return project?.name ?? '\u2014';
  }

  async function handleStageChange(newStage: string | null) {
    if (!newStage || !lead) return;
    await updateMutation.mutateAsync({ currentStage: newStage as LeadStage });
    toast.success(`Stage updated to ${STAGE_CONFIG[newStage as LeadStage]?.label ?? newStage}`);
  }

  async function handleAddNote(noteText: string) {
    await addNoteMutation.mutateAsync(noteText);
  }

  async function handleReassign(data: AssignLeadRequest) {
    await assignMutation.mutateAsync(data);
  }

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard.writeText(text).then(() => {
      toast.success(`${label} copied`);
    });
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <Users className="mb-3 size-12 text-slate-400" />
        <h3 className="text-lg font-medium text-slate-800">Lead not found</h3>
        <Button variant="secondary" className="mt-4" onClick={() => router.push('/leads')}>
          <ArrowLeft className="mr-2 size-4" />
          Back to Leads
        </Button>
      </div>
    );
  }

  const stageCfg = STAGE_CONFIG[lead.currentStage];
  const tempCfg = lead.temperature ? TEMPERATURE_CONFIG[lead.temperature] : null;

  return (
    <div className="space-y-6">
      {/* Breadcrumbs + header */}
      <div>
        <Breadcrumbs
          items={[
            { label: 'Leads', href: '/leads' },
            { label: lead.fullName },
          ]}
          className="mb-3"
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                {lead.fullName}
              </h1>
              <Badge variant="outline" className="bg-slate-50 font-mono text-xs text-slate-500">
                {lead.displayId}
              </Badge>
              <Select value={lead.currentStage} onValueChange={handleStageChange}>
                <SelectTrigger className="h-7 w-auto gap-1 border-0 bg-transparent px-0 text-sm font-medium shadow-none">
                  <Badge variant="outline" className={stageCfg?.className}>
                    {stageCfg?.label ?? lead.currentStage}
                  </Badge>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STAGE_CONFIG).map(([value, config]) => (
                    <SelectItem key={value} value={value}>
                      {config.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {tempCfg && (
                <Badge variant="outline" className={tempCfg.className}>
                  {tempCfg.label}
                </Badge>
              )}
              {lead.score !== null && (
                <Badge variant="outline" className="bg-slate-50 text-slate-600">
                  Score: {lead.score}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <button
                onClick={() => copyToClipboard(lead.phone, 'Phone')}
                className="flex items-center gap-1 hover:text-slate-900"
              >
                <Phone className="size-3.5" />
                {lead.phone}
                <Copy className="size-3 text-slate-400" />
              </button>
              {lead.email && (
                <button
                  onClick={() => copyToClipboard(lead.email!, 'Email')}
                  className="flex items-center gap-1 hover:text-slate-900"
                >
                  {lead.email}
                  <Copy className="size-3 text-slate-400" />
                </button>
              )}
              <span>Assigned to: {getUserName(lead.assignedToUserId)}</span>
            </div>
          </div>

          {/* Header actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditDrawerOpen(true)}>
              <Pencil className="mr-1.5 size-3.5" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={lead.archivedAt ? '' : 'text-rose-600 hover:bg-rose-50'}
              onClick={() => setArchiveConfirmOpen(true)}
            >
              {lead.archivedAt ? (
                <>
                  <ArchiveRestore className="mr-1.5 size-3.5" />
                  Restore
                </>
              ) : (
                <>
                  <Archive className="mr-1.5 size-3.5" />
                  Archive
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Quick action bar */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            clickToCallMutation.mutate();
            if (lead?.phone) window.location.href = `tel:${lead.phone}`;
          }}
          disabled={clickToCallMutation.isPending}
        >
          <Phone className="mr-1.5 size-4" />
          {clickToCallMutation.isPending ? 'Calling...' : 'Call'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSendWhatsAppOpen(true)}
        >
          <MessageCircle className="mr-1.5 size-4" />
          WhatsApp
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSendEmailOpen(true)}
        >
          <Mail className="mr-1.5 size-4" />
          Email
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setScheduleVisitOpen(true)}>
          <MapPin className="mr-1.5 size-4" />
          Schedule Visit
        </Button>
        {lead.projectId && (
          <Button variant="secondary" size="sm" onClick={() => setKbChatOpen(true)}>
            <BookOpen className="mr-1.5 size-4" />
            Ask KB
          </Button>
        )}
        <Button size="sm" onClick={() => setNoteDialogOpen(true)}>
          <StickyNote className="mr-1.5 size-4" />
          Add Note
        </Button>
        <Button size="sm" variant="outline" className="text-rose-600 hover:text-rose-700 hover:bg-rose-50" onClick={() => setMeetingRecorderOpen(true)}>
          <Mic className="mr-1.5 size-4" />
          Record MOM
        </Button>
      </div>

      {/* Main content: tabs + right rail */}
      <div className="lg:grid lg:grid-cols-4 lg:gap-6">
        {/* Left: Tabs */}
        <div className="lg:col-span-3">
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
              <TabsTrigger value="calls">Calls</TabsTrigger>
              <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
              <TabsTrigger value="email">Email</TabsTrigger>
              <TabsTrigger value="visits">Visits</TabsTrigger>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
            </TabsList>

            <TabsContent value="overview">
              <OverviewTab lead={lead} getProjectName={getProjectName} />
            </TabsContent>
            <TabsContent value="timeline">
              <TimelineTab timeline={timeline} getUserName={getUserName} />
            </TabsContent>
            <TabsContent value="notes">
              <NotesTab
                notes={lead.notes}
                getUserName={getUserName}
                onAddNote={() => setNoteDialogOpen(true)}
              />
            </TabsContent>
            <TabsContent value="calls">
              <CallsTab leadId={leadId} customerPhone={lead?.phone ?? ''} />
            </TabsContent>
            <TabsContent value="whatsapp">
              <WhatsAppTab leadId={leadId} customerPhone={lead?.phone ?? ''} />
            </TabsContent>
            <TabsContent value="email">
              <EmailTab leadId={leadId} leadEmail={lead?.email ?? ''} onSendEmail={() => setSendEmailOpen(true)} />
            </TabsContent>
            <TabsContent value="visits">
              <VisitsTab
                leadId={leadId}
                projectId={lead.projectId}
                onSchedule={() => setScheduleVisitOpen(true)}
              />
            </TabsContent>
            <TabsContent value="tasks">
              <TasksTab leadId={leadId} onCreateTask={() => setCreateTaskOpen(true)} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Right rail */}
        <div className="mt-6 lg:col-span-1 lg:mt-0">
          <RightRail
            lead={lead}
            getUserName={getUserName}
            onReassign={() => setReassignDialogOpen(true)}
            activeCPs={activeCPs}
            onUpdateCP={(cpId) => updateMutation.mutate({ channelPartnerId: cpId })}
          />
        </div>
      </div>

      {/* Dialogs */}
      <AddNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        onSubmit={handleAddNote}
      />
      <ReassignDialog
        open={reassignDialogOpen}
        onOpenChange={setReassignDialogOpen}
        onSubmit={handleReassign}
        users={users}
        currentAssigneeId={lead.assignedToUserId}
      />
      <ScheduleVisitDrawer
        open={scheduleVisitOpen}
        onOpenChange={setScheduleVisitOpen}
        leadId={leadId}
        defaultProjectId={lead.projectId ?? undefined}
      />
      <CreateTaskDrawer
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        defaultLeadId={leadId}
      />
      <SendMessageDialog
        open={sendWhatsAppOpen}
        onOpenChange={setSendWhatsAppOpen}
        leadId={leadId}
        customerPhone={lead.phone}
      />
      <SendEmailDialog
        open={sendEmailOpen}
        onOpenChange={setSendEmailOpen}
        leadId={leadId}
        leadEmail={lead.email ?? ''}
      />
      {lead.projectId && (
        <KbChatDrawer
          open={kbChatOpen}
          onOpenChange={setKbChatOpen}
          projectId={lead.projectId}
        />
      )}
      
      <MeetingRecorder 
        open={meetingRecorderOpen}
        onOpenChange={setMeetingRecorderOpen}
        leadId={leadId}
      />

      <LeadFormDrawer
        open={editDrawerOpen}
        onOpenChange={setEditDrawerOpen}
        editData={lead}
        projects={projects}
        onSubmit={async (data) => {
          await updateMutation.mutateAsync(data as UpdateLeadRequest);
          setEditDrawerOpen(false);
          toast.success('Lead updated');
        }}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={lead.archivedAt ? 'Restore lead?' : 'Archive lead?'}
        description={
          lead.archivedAt
            ? `${lead.fullName} will reappear in the active list.`
            : `${lead.fullName} will move to the archived section. Their timeline and tasks are preserved and you can restore later.`
        }
        confirmLabel={lead.archivedAt ? 'Restore' : 'Archive'}
        intent={lead.archivedAt ? 'default' : 'destructive'}
        loading={archiveMutation.isPending}
        onConfirm={() => archiveMutation.mutate()}
      />
    </div>
  );
}

// ── Overview Tab ────────────────────────────────────────────────

function OverviewTab({
  lead,
  getProjectName,
}: {
  lead: LeadDetailResponse;
  getProjectName: (id: string | null) => string;
}) {
  const budgetRange =
    lead.budgetMin !== null || lead.budgetMax !== null
      ? `${formatBudget(lead.budgetMin)} \u2013 ${formatBudget(lead.budgetMax)}`
      : '\u2014';

  return (
    <div className="space-y-4">
      <div className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <OverviewField label="Project" value={getProjectName(lead.projectId)} />
        <OverviewField label="Source" value={lead.source ?? '\u2014'} />
        <OverviewField label="Budget Range" value={budgetRange} />
        <OverviewField label="Preferred BHK" value={lead.preferredBhk ?? '\u2014'} />
        <OverviewField
          label="Preferred Facing"
          value={
            lead.preferredFacing
              ? lead.preferredFacing
                  .toLowerCase()
                  .split('_')
                  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                  .join(' ')
              : '\u2014'
          }
        />
        <OverviewField label="Possession Timeline" value={lead.possessionTimeline ?? '\u2014'} />
        <OverviewField label="Created" value={formatDate(lead.createdAt)} />
        <OverviewField label="Updated" value={formatDate(lead.updatedAt)} />
        <OverviewField label="Last Contacted" value={formatDateTime(lead.lastContactedAt)} />
        <OverviewField label="Next Followup" value={formatDateTime(lead.nextFollowupAt)} />
      </div>

      {lead.tags.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Tags</p>
          <div className="flex flex-wrap gap-1.5">
            {lead.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="bg-slate-50 text-slate-600">
                {tag}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-900">{value}</p>
    </div>
  );
}

// ── Timeline Tab ────────────────────────────────────────────────

const TIMELINE_TYPE_CONFIG: Record<
  string,
  { label: string; icon: typeof Phone; dotColor: string; bgColor: string; textColor: string }
> = {
  note: {
    label: 'Note',
    icon: StickyNote,
    dotColor: 'border-amber-400 bg-amber-50',
    bgColor: 'bg-amber-50',
    textColor: 'text-amber-700',
  },
  assignment: {
    label: 'Assignment',
    icon: ArrowRightLeft,
    dotColor: 'border-blue-400 bg-blue-50',
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-700',
  },
  stage_change: {
    label: 'Stage Change',
    icon: TrendingUp,
    dotColor: 'border-purple-400 bg-purple-50',
    bgColor: 'bg-purple-50',
    textColor: 'text-purple-700',
  },
  call: {
    label: 'Call',
    icon: Phone,
    dotColor: 'border-red-400 bg-red-50',
    bgColor: 'bg-red-50',
    textColor: 'text-red-700',
  },
  whatsapp: {
    label: 'WhatsApp',
    icon: MessageCircle,
    dotColor: 'border-green-400 bg-green-50',
    bgColor: 'bg-green-50',
    textColor: 'text-green-700',
  },
  email: {
    label: 'Email',
    icon: Mail,
    dotColor: 'border-indigo-400 bg-indigo-50',
    bgColor: 'bg-indigo-50',
    textColor: 'text-indigo-700',
  },
};

function TimelineEntryDetails({
  entry,
  getUserName,
}: {
  entry: TimelineEntryResponse;
  getUserName: (id: string | null) => string;
}) {
  const d = entry.details;

  switch (entry.type) {
    case 'note':
      return null; // description already has the note text

    case 'assignment': {
      const from = getUserName(d.fromUserId as string | null);
      const to = getUserName(d.toUserId as string | null);
      return (
        <div className="mt-1.5 rounded-md bg-blue-50/50 px-3 py-2 text-xs text-slate-600">
          <span className="font-medium">{from}</span>
          <ArrowRightLeft className="mx-1.5 inline size-3 text-blue-500" />
          <span className="font-medium">{to}</span>
          {d.reason != null && <p className="mt-1 text-slate-500">Reason: {String(d.reason)}</p>}
        </div>
      );
    }

    case 'stage_change': {
      const prev = d.previousStage as string | undefined;
      const next = d.newStage as string | undefined;
      if (!prev && !next) return null;
      return (
        <div className="mt-1.5 flex items-center gap-2 text-xs">
          {prev && (
            <Badge variant="outline" className="bg-slate-50 text-slate-500">
              {prev.replace(/_/g, ' ')}
            </Badge>
          )}
          {prev && next && <TrendingUp className="size-3 text-purple-500" />}
          {next && (
            <Badge variant="outline" className="bg-purple-50 text-purple-700">
              {next.replace(/_/g, ' ')}
            </Badge>
          )}
        </div>
      );
    }

    case 'call': {
      const customerPhone = d.customerPhone != null ? String(d.customerPhone) : null;
      const durationSeconds = d.durationSeconds != null ? Number(d.durationSeconds) : null;
      const disposition = d.disposition != null ? String(d.disposition) : null;
      if (!customerPhone && !durationSeconds && !disposition) return null;
      return (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {customerPhone && (
            <span className="flex items-center gap-1">
              <Phone className="size-3" />
              {customerPhone}
            </span>
          )}
          {durationSeconds != null && (
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {durationSeconds}s
            </span>
          )}
          {disposition && (
            <Badge variant="outline" className="text-[10px]">
              {disposition.replace(/_/g, ' ')}
            </Badge>
          )}
        </div>
      );
    }

    case 'whatsapp': {
      const content = d.content != null ? String(d.content) : null;
      const messageType = d.messageType != null ? String(d.messageType) : null;
      const waStatus = d.status != null ? String(d.status) : null;
      return (
        <div className="mt-1.5 space-y-1 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            {messageType && (
              <Badge variant="outline" className="text-[10px]">
                {messageType.toLowerCase()}
              </Badge>
            )}
            {waStatus && (
              <Badge variant="outline" className="text-[10px]">
                {waStatus.toLowerCase()}
              </Badge>
            )}
          </div>
          {content && (
            <p className="rounded-md bg-green-50/50 px-3 py-1.5 text-slate-600">{content}</p>
          )}
        </div>
      );
    }

    case 'email': {
      const emailStatus = d.status != null ? String(d.status) : null;
      const toEmail = d.toEmail != null ? String(d.toEmail) : null;
      return (
        <div className="mt-1.5 space-y-1 text-xs text-slate-500">
          {toEmail && <span>To: {toEmail}</span>}
          <div className="flex items-center gap-2">
            {emailStatus && (
              <Badge variant="outline" className="text-[10px]">
                {emailStatus.toLowerCase()}
              </Badge>
            )}
            {d.openedAt != null && (
              <span className="flex items-center gap-1 text-indigo-600">
                <Eye className="size-3" />
                Opened
              </span>
            )}
            {d.clickedAt != null && (
              <span className="flex items-center gap-1 text-purple-600">
                <MousePointer className="size-3" />
                Clicked
              </span>
            )}
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}

function TimelineTab({
  timeline,
  getUserName,
}: {
  timeline: TimelineEntryResponse[];
  getUserName: (id: string | null) => string;
}) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);

  if (timeline.length === 0) {
    return (
      <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
        <p className="text-sm text-slate-600">No timeline entries yet.</p>
      </div>
    );
  }

  // Collect all types present in the timeline
  const presentTypes = Array.from(new Set(timeline.map((e) => e.type)));

  // Filter entries
  const filtered =
    activeFilters.size === 0 ? timeline : timeline.filter((e) => activeFilters.has(e.type));

  function toggleFilter(type: string) {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }

  return (
    <div className="space-y-3">
      {/* Filter bar */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-700">
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
          {activeFilters.size > 0 && (
            <span className="ml-1 text-slate-400">
              (filtered from {timeline.length})
            </span>
          )}
        </p>
        <Button
          size="sm"
          variant={showFilters ? 'default' : 'secondary'}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="mr-1.5 size-3.5" />
          Filter
        </Button>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-1.5">
          {presentTypes.map((type) => {
            const cfg = TIMELINE_TYPE_CONFIG[type];
            const active = activeFilters.has(type);
            const Icon = cfg?.icon ?? ClipboardList;
            return (
              <button
                key={type}
                onClick={() => toggleFilter(type)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? `${cfg?.bgColor ?? 'bg-slate-100'} ${cfg?.textColor ?? 'text-slate-700'} border-current`
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Icon className="size-3" />
                {cfg?.label ?? type}
              </button>
            );
          })}
          {activeFilters.size > 0 && (
            <button
              onClick={() => setActiveFilters(new Set())}
              className="text-xs text-slate-400 hover:text-slate-600 px-2"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Timeline entries */}
      <div className="relative ml-4 border-l-2 border-slate-200 pl-6">
        {filtered.map((entry, idx) => {
          const cfg = TIMELINE_TYPE_CONFIG[entry.type];
          const Icon = cfg?.icon ?? ClipboardList;
          const isExpanded = expandedIdx === idx;
          const hasDetails =
            entry.type === 'assignment' ||
            entry.type === 'stage_change' ||
            entry.type === 'call' ||
            entry.type === 'whatsapp' ||
            entry.type === 'email';

          return (
            <div key={idx} className="relative pb-5 last:pb-0">
              {/* Icon dot */}
              <div
                className={`absolute top-0.5 -left-[33px] flex size-4 items-center justify-center rounded-full border-2 ${cfg?.dotColor ?? 'border-slate-300 bg-white'}`}
              >
                <Icon className="size-2.5" />
              </div>

              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] px-1.5 py-0 ${cfg?.bgColor ?? 'bg-slate-50'} ${cfg?.textColor ?? 'text-slate-600'}`}
                      >
                        {cfg?.label ?? entry.type}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{entry.description}</p>
                    {entry.actorUserId && (
                      <p className="text-xs text-slate-500">
                        by {getUserName(entry.actorUserId)}
                      </p>
                    )}
                  </div>
                  {hasDetails && (
                    <button
                      onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                      className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      {isExpanded ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <TimelineEntryDetails entry={entry} getUserName={getUserName} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Notes Tab ───────────────────────────────────────────────────

function NotesTab({
  notes,
  getUserName,
  onAddNote,
}: {
  notes: LeadNoteResponse[];
  getUserName: (id: string | null) => string;
  onAddNote: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">Notes ({notes.length})</h3>
        <Button size="sm" variant="secondary" onClick={onAddNote}>
          <Plus className="mr-1.5 size-4" />
          Add Note
        </Button>
      </div>

      {notes.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <StickyNote className="mb-2 size-8 text-slate-400" />
          <p className="text-sm text-slate-600">No notes yet. Add the first note.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <Card key={note.id} size="sm">
              <CardContent>
                <p className="text-sm whitespace-pre-wrap text-slate-800">{note.noteText}</p>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <span>{getUserName(note.userId)}</span>
                  <span>&middot;</span>
                  <span>{formatDateTime(note.createdAt)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Right Rail ──────────────────────────────────────────────────

function RightRail({
  lead,
  getUserName,
  onReassign,
  activeCPs,
  onUpdateCP,
}: {
  lead: LeadDetailResponse;
  getUserName: (id: string | null) => string;
  onReassign: () => void;
  activeCPs: { id: string; name: string; companyName?: string | null }[];
  onUpdateCP: (cpId: string) => void;
}) {
  const score = lead.score ?? 0;

  const { data: scoreHistory } = useQuery({
    queryKey: ['lead-score-history', lead.id],
    queryFn: () => leadsApi.scoreHistory(lead.id).then((r) => r.data),
  });

  const latestScore = scoreHistory?.[0];

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Lead Score</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-center">
            <ScoreGauge score={score} />
          </div>
          {scoreHistory && <ScoreHistoryChart history={scoreHistory} />}
          {latestScore && <ScoreFactors factorsJson={latestScore.factorsJson} />}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <MetaField label="Source" value={lead.source ?? '\u2014'} />
            <div>
              <p className="text-xs font-medium text-slate-500">Channel Partner</p>
              <Select
                value={lead.channelPartnerId ?? ''}
                onValueChange={(val) => {
                  if (val) {
                    onUpdateCP(val);
                  }
                }}
              >
                <SelectTrigger className="mt-1 h-8 w-full text-xs">
                  <SelectValue placeholder="Select CP">
                    {lead.channelPartnerId
                      ? (activeCPs.find((cp) => cp.id === lead.channelPartnerId)?.name ??
                        'Unknown CP')
                      : 'No CP assigned'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeCPs.map((cp) => (
                    <SelectItem key={cp.id} value={cp.id}>
                      {cp.name}
                      {cp.companyName ? ` (${cp.companyName})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <MetaField label="Created By" value={getUserName(lead.createdByUserId)} />
            <MetaField label="Created At" value={formatDate(lead.createdAt)} />
            <MetaField label="Last Contacted" value={formatDateTime(lead.lastContactedAt)} />
            <MetaField label="Assigned At" value={formatDateTime(lead.assignedAt)} />
            <MetaField label="Assigned By" value={getUserName(lead.assignedByUserId)} />
          </div>
        </CardContent>
      </Card>

      <Button variant="secondary" className="w-full" onClick={onReassign}>
        <Users className="mr-2 size-4" />
        Reassign Lead
      </Button>
    </div>
  );
}

function MetaField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-sm text-slate-800">{value}</p>
    </div>
  );
}

// ── Visits Tab ─────────────────────────────────────────────────

function VisitsTab({
  leadId,
  projectId,
  onSchedule,
}: {
  leadId: string;
  projectId: string | null;
  onSchedule: () => void;
}) {
  const { data: visits = [], isLoading } = useQuery({
    queryKey: ['lead-visits', leadId],
    queryFn: () => visitsApi.getByLead(leadId).then((res) => res.data),
  });

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">Visits ({visits.length})</h3>
        <Button size="sm" variant="secondary" onClick={onSchedule}>
          <Plus className="mr-1.5 size-4" />
          Schedule Visit
        </Button>
      </div>

      {visits.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <MapPin className="mb-2 size-8 text-slate-400" />
          <p className="text-sm text-slate-600">No site visits yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visits.map((visit: SiteVisitResponse) => (
            <VisitCard key={visit.id} visit={visit} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tasks Tab ─────────────────────────────────────────────────

function TasksTab({ leadId, onCreateTask }: { leadId: string; onCreateTask: () => void }) {
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['lead-tasks', leadId],
    queryFn: () => tasksApi.getByLead(leadId).then((res) => res.data),
  });

  const [completeTarget, setCompleteTarget] = useState<TaskResponse | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">Tasks ({tasks.length})</h3>
        <Button size="sm" variant="secondary" onClick={onCreateTask}>
          <Plus className="mr-1.5 size-4" />
          Create Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <ClipboardList className="mb-2 size-8 text-slate-400" />
          <p className="text-sm text-slate-600">No tasks yet. Create the first task.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task: TaskResponse) => (
            <TaskCard key={task.id} task={task} onComplete={() => setCompleteTarget(task)} />
          ))}
        </div>
      )}

      {completeTarget && (
        <CompleteTaskDrawer
          open={!!completeTarget}
          onOpenChange={(open) => {
            if (!open) setCompleteTarget(null);
          }}
          taskId={completeTarget.id}
          taskTitle={completeTarget.title}
        />
      )}
    </div>
  );
}

// ── Calls Tab ──────────────────────────────────────────────────

function CallsTab({ leadId, customerPhone }: { leadId: string; customerPhone: string }) {
  const { data: calls = [], isLoading } = useQuery({
    queryKey: ['lead-calls', leadId],
    queryFn: () => telephonyApi.getByLead(leadId).then((res) => res.data),
  });

  const [dispositionTarget, setDispositionTarget] = useState<CallLogResponse | null>(null);
  const [suggestedDisposition, setSuggestedDisposition] = useState<CallDisposition | undefined>(undefined);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">Calls ({calls.length})</h3>
        <Button variant="secondary" size="sm" onClick={() => setUploadDialogOpen(true)}>
          <Plus className="mr-1 size-4" />
          Upload Recording
        </Button>
      </div>

      {calls.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <Phone className="mb-2 size-8 text-slate-400" />
          <p className="text-sm text-slate-600">No calls yet. Upload a recording or use the Call button.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {calls.map((call: CallLogResponse) => (
            <CallCard
              key={call.id}
              call={call}
              onSetDisposition={(c, suggested) => {
                setDispositionTarget(c);
                setSuggestedDisposition(suggested);
              }}
            />
          ))}
        </div>
      )}

      <DispositionDialog
        open={!!dispositionTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDispositionTarget(null);
            setSuggestedDisposition(undefined);
          }
        }}
        call={dispositionTarget}
        suggestedDisposition={suggestedDisposition}
      />

      <UploadRecordingDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        leadId={leadId}
        customerPhone={customerPhone}
      />
    </div>
  );
}

// ── WhatsApp Tab ──────────────────────────────────────────────

function WhatsAppTab({
  leadId,
  customerPhone,
}: {
  leadId: string;
  customerPhone: string;
}) {
  const queryClient = useQueryClient();
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['lead-whatsapp', leadId],
    queryFn: () => whatsappApi.getByLead(leadId).then((res) => res.data),
  });

  const [draft, setDraft] = useState('');
  const [sendDialogOpen, setSendDialogOpen] = useState(false);

  const sendMutation = useMutation({
    mutationFn: () =>
      whatsappApi.sendMessage({
        leadId,
        customerPhone,
        content: draft.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-whatsapp', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline'] });
      setDraft('');
      toast.success('Message sent');
    },
    onError: (err: unknown) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? null;
      // AiSensy returns "User is not in 24-hour conversation window" or similar.
      toast.error(
        detail ??
          'Send failed. Free-form messages only work within 24 hours of the customer’s last reply — otherwise use a template.'
      );
    },
  });

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (draft.trim() && !sendMutation.isPending) sendMutation.mutate();
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">
          Messages ({messages.length})
        </h3>
        <Button size="sm" variant="ghost" onClick={() => setSendDialogOpen(true)}>
          <MessageCircle className="mr-1.5 size-4" />
          Send template
        </Button>
      </div>

      <div className="flex h-[420px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        {/* Scrollable chat history */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <MessageCircle className="mb-2 size-8 text-slate-400" />
              <p className="text-sm text-slate-600">
                No WhatsApp messages yet. Type below to start the conversation.
              </p>
            </div>
          ) : (
            [...messages]
              .reverse()
              .map((msg: WhatsAppMessageResponse) => (
                <MessageBubble key={msg.id} message={msg} />
              ))
          )}
        </div>

        {/* Inline composer */}
        <div className="border-t border-slate-200 bg-white p-2">
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message... (Enter to send, Shift+Enter for newline)"
              className="focus:border-indigo-400 focus:ring-indigo-500/20 max-h-32 min-h-9 flex-1 resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:ring-2 focus:outline-none"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => draft.trim() && sendMutation.mutate()}
              disabled={!draft.trim() || sendMutation.isPending}
            >
              <MessageCircle className="size-4" />
            </Button>
          </div>
          <p className="mt-1 px-1 text-[10px] text-slate-400">
            Free-form messages require the customer to have messaged us in the last 24 hours.
            For cold outreach, use &ldquo;Send template&rdquo;.
          </p>
        </div>
      </div>

      <SendMessageDialog
        open={sendDialogOpen}
        onOpenChange={setSendDialogOpen}
        leadId={leadId}
        customerPhone={customerPhone}
      />
    </div>
  );
}

// ── Email Tab ───────────────────────────────────────────────────

function EmailTab({
  leadId,
  leadEmail,
  onSendEmail,
}: {
  leadId: string;
  leadEmail: string;
  onSendEmail: () => void;
}) {
  const { data: emails = [], isLoading } = useQuery({
    queryKey: ['lead-emails', leadId],
    queryFn: () => emailApi.getByLead(leadId).then((res) => res.data),
  });

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-700">
          Emails ({emails.length})
        </h3>
        <Button size="sm" variant="secondary" onClick={onSendEmail}>
          <Mail className="mr-1.5 size-4" />
          Send Email
        </Button>
      </div>

      {emails.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <Mail className="mb-2 size-8 text-slate-400" />
          <p className="text-sm text-slate-600">
            No emails sent yet. Send the first one.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {emails.map((email: EmailResponse) => (
            <EmailCard key={email.id} email={email} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Score Gauge (SVG) ───────────────────────────────────────────

function ScoreGauge({ score }: { score: number }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score, 0), 100);
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative flex size-24 items-center justify-center">
      <svg className="size-24 -rotate-90" viewBox="0 0 100 100">
        {/* Background circle */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-slate-100"
        />
        {/* Progress circle */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="text-rose-600"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold text-slate-900">{score}</span>
        <span className="text-[10px] text-slate-500">/ 100</span>
      </div>
    </div>
  );
}
