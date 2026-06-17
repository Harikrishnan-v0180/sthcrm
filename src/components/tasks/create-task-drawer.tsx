'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { tasksApi, leadsApi, usersApi } from '@/lib/api/client';
import type { LeadResponse, UserResponse, TaskResponse, TaskType } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'followup_call', label: 'Follow-up Call' },
  { value: 'followup_whatsapp', label: 'Follow-up WhatsApp' },
  { value: 'followup_meeting', label: 'Follow-up Meeting' },
  { value: 'site_visit', label: 'Site Visit' },
  { value: 'custom', label: 'Custom Task' },
];

const schema = z.object({
  leadId: z.string().min(1, 'Lead is required'),
  type: z.string().min(1, 'Task type is required'),
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  scheduledFor: z.string().min(1, 'Scheduled time is required'),
  dueBy: z.string().min(1, 'Due date is required'),
  assignedUserId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CreateTaskDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLeadId?: string;
  /** Called with the created task — lets the parent toggle views so the new row is visible. */
  onCreated?: (task: TaskResponse) => void;
}

export function CreateTaskDrawer({ open, onOpenChange, defaultLeadId, onCreated }: CreateTaskDrawerProps) {
  const queryClient = useQueryClient();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      leadId: defaultLeadId ?? '',
      type: '',
      title: '',
      description: '',
      scheduledFor: '',
      dueBy: '',
      assignedUserId: '',
    },
  });

  useEffect(() => {
    if (open && defaultLeadId) {
      form.setValue('leadId', defaultLeadId);
    }
  }, [open, defaultLeadId, form]);

  const { data: leadsPage } = useQuery({
    queryKey: ['leads', { page: 0, size: 200 }],
    queryFn: () => leadsApi.list({ page: 0, size: 200 }).then((res) => res.data),
    enabled: open && !defaultLeadId,
  });

  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200 }],
    queryFn: () => usersApi.list({ page: 0, size: 200 }).then((res) => res.data),
    enabled: open,
  });

  const leads = leadsPage?.content ?? [];
  const users = usersPage?.content ?? [];

  const createMutation = useMutation({
    mutationFn: (data: FormValues) =>
      tasksApi.create({
        leadId: data.leadId,
        type: data.type as TaskType,
        title: data.title,
        description: data.description || undefined,
        scheduledFor: new Date(data.scheduledFor).toISOString(),
        dueBy: new Date(data.dueBy).toISOString(),
        assignedUserId: data.assignedUserId || undefined,
      }),
    onSuccess: (resp) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-day'] });
      queryClient.invalidateQueries({ queryKey: ['overdue-count'] });
      queryClient.invalidateQueries({ queryKey: ['lead'] });
      toast.success('Task created');
      form.reset();
      onOpenChange(false);
      if (onCreated && resp.data) onCreated(resp.data);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) form.reset();
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Create Task</SheetTitle>
          <SheetDescription>Schedule a follow-up or task for a lead.</SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          {!defaultLeadId && (
            <div className="space-y-1.5">
              <Label>Lead</Label>
              <Select
                value={form.watch('leadId')}
                onValueChange={(val) => {
                  if (val) form.setValue('leadId', val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select lead" />
                </SelectTrigger>
                <SelectContent>
                  {leads.map((l: LeadResponse) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.fullName} ({l.displayId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.leadId && (
                <p className="text-destructive text-xs">{form.formState.errors.leadId.message}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Task Type</Label>
            <Select
              value={form.watch('type')}
              onValueChange={(val) => {
                if (val) form.setValue('type', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {TASK_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.type && (
              <p className="text-destructive text-xs">{form.formState.errors.type.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="e.g. Follow up on pricing discussion"
              {...form.register('title')}
            />
            {form.formState.errors.title && (
              <p className="text-destructive text-xs">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              rows={2}
              placeholder="Additional details..."
              {...form.register('description')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="scheduledFor">Scheduled For</Label>
            <Input id="scheduledFor" type="datetime-local" {...form.register('scheduledFor')} />
            {form.formState.errors.scheduledFor && (
              <p className="text-destructive text-xs">
                {form.formState.errors.scheduledFor.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dueBy">Due By</Label>
            <Input id="dueBy" type="datetime-local" {...form.register('dueBy')} />
            {form.formState.errors.dueBy && (
              <p className="text-destructive text-xs">{form.formState.errors.dueBy.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Assign To</Label>
            <Select
              value={form.watch('assignedUserId') || ''}
              onValueChange={(val) => {
                if (val) form.setValue('assignedUserId', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Assign to me (default)" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u: UserResponse) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Create Task
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
