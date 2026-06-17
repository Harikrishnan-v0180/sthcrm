'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Zap, Power, Trash2, Sparkles } from 'lucide-react';
import { workflowApi, whatsappApi } from '@/lib/api/client';
import type {
  WorkflowRuleResponse,
  WorkflowRuleRequest,
  WhatsAppTemplateResponse,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const TRIGGER_OPTIONS = [
  { value: 'lead.created', label: 'Lead created' },
  { value: 'lead.stage_changed', label: 'Lead stage changed' },
  { value: 'visit.completed', label: 'Visit completed' },
  { value: 'task.overdue', label: 'Task overdue' },
  { value: 'call.completed', label: 'Call completed' },
  { value: 'whatsapp.received', label: 'WhatsApp reply received' },
];

const ACTION_OPTIONS = [
  { value: 'send_whatsapp_template', label: 'Send WhatsApp template' },
  { value: 'create_task', label: 'Create follow-up task' },
  { value: 'notify_user', label: 'Notify a user' },
  { value: 'assign_lead', label: 'Assign lead to user' },
];

function relativeTime(iso: string | null): string {
  if (!iso) return 'never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function actionSummary(actionsJson: string): string {
  try {
    const actions: Array<{ type: string; templateName?: string; title?: string }> =
      JSON.parse(actionsJson);
    return actions
      .map((a) => {
        if (a.type === 'send_whatsapp_template')
          return `Send WA: ${a.templateName ?? '?'}`;
        if (a.type === 'create_task') return `Create task: ${a.title ?? 'Follow up'}`;
        if (a.type === 'notify_user') return `Notify: ${a.title ?? '—'}`;
        if (a.type === 'assign_lead') return 'Assign lead';
        return a.type;
      })
      .join(' · ');
  } catch {
    return actionsJson;
  }
}

export default function WorkflowsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => workflowApi.list().then((r) => r.data),
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: () => whatsappApi.listTemplates().then((r) => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => workflowApi.toggle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
    onError: () => toast.error('Could not toggle rule'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => workflowApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.success('Rule deleted');
    },
    onError: () => toast.error('Could not delete rule'),
  });

  const createMutation = useMutation({
    mutationFn: (data: WorkflowRuleRequest) => workflowApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setCreateOpen(false);
      toast.success('Workflow rule created');
    },
    onError: () => toast.error('Could not create rule'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            <Zap className="size-5 text-brand-yellow-500 sm:size-6" />
            Workflow Automation
          </h1>
          <p className="hidden text-sm text-neutral-500 sm:block">
            Rules that fire on lead, visit, call, or WhatsApp events — no manual
            work, no missed follow-ups.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" /> New rule
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-neutral-500">Loading rules…</p>
      ) : rules.length === 0 ? (
        <Card className="p-10 text-center">
          <Sparkles className="mx-auto size-10 text-neutral-300" />
          <p className="mt-3 text-base font-medium">No automation rules yet</p>
          <p className="mt-1 text-sm text-neutral-500">
            Create your first rule to auto-send welcome templates, assign leads,
            or schedule follow-up tasks the moment something happens.
          </p>
          <Button className="mt-4" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 size-4" /> Create rule
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rules.map((rule: WorkflowRuleResponse) => (
            <Card key={rule.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-semibold">{rule.name}</h3>
                    {rule.enabled ? (
                      <Badge className="bg-success-50 text-success-700 hover:bg-success-50">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-neutral-500">
                        Paused
                      </Badge>
                    )}
                  </div>
                  {rule.description && (
                    <p className="mt-0.5 text-xs text-neutral-500 line-clamp-2">
                      {rule.description}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleMutation.mutate(rule.id)}
                    disabled={toggleMutation.isPending}
                  >
                    <Power className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (confirm(`Delete rule "${rule.name}"?`)) {
                        deleteMutation.mutate(rule.id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="size-4 text-brand-red" />
                  </Button>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex gap-2">
                  <span className="font-medium text-neutral-500">When:</span>
                  <span className="text-neutral-800">
                    {TRIGGER_OPTIONS.find((t) => t.value === rule.triggerEvent)
                      ?.label ?? rule.triggerEvent}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="font-medium text-neutral-500">Then:</span>
                  <span className="text-neutral-800">
                    {actionSummary(rule.actionsJson)}
                  </span>
                </div>
                <div className="flex gap-4 pt-1 text-[11px] text-neutral-500">
                  <span>
                    Fired <b>{rule.fireCount}</b>×
                  </span>
                  <span>Last: {relativeTime(rule.lastFiredAt)}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <CreateRuleDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        templates={templates}
        onSubmit={(data) => createMutation.mutate(data)}
        submitting={createMutation.isPending}
      />
    </div>
  );
}

function CreateRuleDialog({
  open,
  onOpenChange,
  templates,
  onSubmit,
  submitting,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  templates: WhatsAppTemplateResponse[];
  onSubmit: (data: WorkflowRuleRequest) => void;
  submitting: boolean;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('lead.created');
  const [actionType, setActionType] = useState('send_whatsapp_template');
  const [templateName, setTemplateName] = useState('');
  const [variables, setVariables] = useState('{{lead.firstName}}');
  const [taskTitle, setTaskTitle] = useState('Follow up');
  const [taskDueMinutes, setTaskDueMinutes] = useState('60');

  function buildActionsJson(): string {
    switch (actionType) {
      case 'send_whatsapp_template':
        return JSON.stringify([
          {
            type: 'send_whatsapp_template',
            templateName,
            variables: variables
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        ]);
      case 'create_task':
        return JSON.stringify([
          {
            type: 'create_task',
            title: taskTitle,
            taskType: 'followup_call',
            dueInMinutes: Number(taskDueMinutes) || 60,
            assignTo: 'current_lead_owner',
          },
        ]);
      case 'notify_user':
        return JSON.stringify([
          {
            type: 'notify_user',
            title: name || 'Workflow alert',
            body: description || 'A workflow rule fired',
            userId: '00000000-0000-0000-0000-000000000010',
          },
        ]);
      default:
        return '[]';
    }
  }

  function handleSubmit() {
    if (!name.trim()) {
      toast.error('Name required');
      return;
    }
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      triggerEvent,
      conditionsJson: '[]',
      actionsJson: buildActionsJson(),
      enabled: true,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New automation rule</DialogTitle>
          <DialogDescription>
            Pick a trigger and an action. Lead variables like{' '}
            <code className="rounded bg-neutral-100 px-1 text-[11px]">
              {'{{lead.firstName}}'}
            </code>{' '}
            are filled in at send time.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rule-name">Name</Label>
            <Input
              id="rule-name"
              placeholder="Welcome new website leads"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rule-desc">Description (optional)</Label>
            <Textarea
              id="rule-desc"
              placeholder="What this rule does"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>When (trigger)</Label>
              <Select
                value={triggerEvent}
                onValueChange={(v) => v && setTriggerEvent(v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRIGGER_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Then (action)</Label>
              <Select
                value={actionType}
                onValueChange={(v) => v && setActionType(v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_OPTIONS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {actionType === 'send_whatsapp_template' && (
            <div className="space-y-3 rounded-md border border-neutral-200 bg-neutral-50 p-3">
              <div className="space-y-1.5">
                <Label>WhatsApp template</Label>
                <Select
                  value={templateName}
                  onValueChange={(v) => v && setTemplateName(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pick an AiSensy template" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.length === 0 ? (
                      <SelectItem value="payment_reminder" disabled>
                        (no templates synced — type name below)
                      </SelectItem>
                    ) : (
                      templates.map((t) => (
                        <SelectItem key={t.id} value={t.name}>
                          {t.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <Input
                  className="mt-1"
                  placeholder="Or type template name (e.g. payment_reminder)"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Variables (comma-separated)</Label>
                <Input
                  placeholder="{{lead.firstName}}, {{lead.displayId}}, 30-Jun"
                  value={variables}
                  onChange={(e) => setVariables(e.target.value)}
                />
                <p className="text-[11px] text-neutral-500">
                  Available: <code>{'{{lead.name}}'}</code>,{' '}
                  <code>{'{{lead.firstName}}'}</code>,{' '}
                  <code>{'{{lead.phone}}'}</code>,{' '}
                  <code>{'{{lead.email}}'}</code>,{' '}
                  <code>{'{{lead.displayId}}'}</code>
                </p>
              </div>
            </div>
          )}

          {actionType === 'create_task' && (
            <div className="space-y-3 rounded-md border border-neutral-200 bg-neutral-50 p-3">
              <div className="space-y-1.5">
                <Label>Task title</Label>
                <Input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Due in (minutes)</Label>
                <Input
                  type="number"
                  value={taskDueMinutes}
                  onChange={(e) => setTaskDueMinutes(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Creating…' : 'Create rule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
