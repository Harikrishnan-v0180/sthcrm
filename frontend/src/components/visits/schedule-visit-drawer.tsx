'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, AlertTriangle } from 'lucide-react';
import { visitsApi, projectsApi, usersApi, leadsApi } from '@/lib/api/client';
import type { ProjectResponse, UserResponse, ConflictWarning, LeadResponse } from '@/lib/api/types';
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
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SearchableMultiSelect } from '@/components/ui/searchable-multi-select';

const schema = z.object({
  leadId: z.string().min(1, 'Lead is required'),
  projectId: z.string().min(1, 'Project is required'),
  scheduledAt: z.string().min(1, 'Date & time is required'),
  durationMinutes: z.string(),
  assignedExecutiveUserId: z.string().min(1, 'Executive is required'),
  assistingUserIds: z.array(z.string()),
  transportRequired: z.boolean(),
  pickupLocation: z.string().optional(),
  attendeesExpected: z.string().optional(),
  internalNotes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface ScheduleVisitDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the lead picker is hidden and this lead is used. When absent, the user picks. */
  leadId?: string;
  defaultProjectId?: string;
}

export function ScheduleVisitDrawer({
  open,
  onOpenChange,
  leadId,
  defaultProjectId,
}: ScheduleVisitDrawerProps) {
  const queryClient = useQueryClient();
  const [conflicts, setConflicts] = useState<ConflictWarning[]>([]);
  const leadIdLocked = Boolean(leadId);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      leadId: leadId ?? '',
      projectId: defaultProjectId ?? '',
      scheduledAt: '',
      durationMinutes: '60',
      assignedExecutiveUserId: '',
      assistingUserIds: [],
      transportRequired: false,
      pickupLocation: '',
      attendeesExpected: '',
      internalNotes: '',
    },
  });

  useEffect(() => {
    if (open && defaultProjectId) {
      form.setValue('projectId', defaultProjectId);
    }
  }, [open, defaultProjectId, form]);

  useEffect(() => {
    if (open && leadId) {
      form.setValue('leadId', leadId);
    }
  }, [open, leadId, form]);

  // Only fetch the lead list when the picker is going to be shown.
  const { data: leadsPage } = useQuery({
    queryKey: ['leads', { page: 0, size: 200, archived: false }],
    queryFn: () =>
      leadsApi.list({ page: 0, size: 200, archived: false }).then((res) => res.data),
    enabled: open && !leadIdLocked,
  });
  const leads = leadsPage?.content ?? [];

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
    enabled: open,
  });

  const { data: usersPage } = useQuery({
    queryKey: ['users', { role: 'SALES_EXECUTIVE', page: 0, size: 200 }],
    queryFn: () => usersApi.list({ page: 0, size: 200 }).then((res) => res.data),
    enabled: open,
  });

  const projects = projectsPage?.content ?? [];
  const users = usersPage?.content ?? [];

  const executiveId = form.watch('assignedExecutiveUserId');
  const scheduledAt = form.watch('scheduledAt');
  const durationMinutes = form.watch('durationMinutes');

  useEffect(() => {
    if (executiveId && scheduledAt) {
      const isoTime = new Date(scheduledAt).toISOString();
      visitsApi
        .checkConflicts(executiveId, isoTime, Number(durationMinutes) || 60)
        .then((res) => setConflicts(res.data))
        .catch(() => setConflicts([]));
    } else {
      setConflicts([]);
    }
  }, [executiveId, scheduledAt, durationMinutes]);

  const createMutation = useMutation({
    mutationFn: (data: FormValues) =>
      visitsApi.create({
        leadId: data.leadId,
        projectId: data.projectId,
        scheduledAt: new Date(data.scheduledAt).toISOString(),
        durationMinutes: Number(data.durationMinutes) || 60,
        assignedExecutiveUserId: data.assignedExecutiveUserId,
        assistingUserIds: data.assistingUserIds.length > 0 ? data.assistingUserIds : undefined,
        transportRequired: data.transportRequired,
        pickupLocation: data.pickupLocation || undefined,
        attendeesExpected: data.attendeesExpected ? Number(data.attendeesExpected) : undefined,
        internalNotes: data.internalNotes || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visits'] });
      queryClient.invalidateQueries({ queryKey: ['lead'] });
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      toast.success('Site visit scheduled');
      form.reset();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      form.reset();
      setConflicts([]);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Schedule Site Visit</SheetTitle>
          <SheetDescription>Book a site visit for this lead.</SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          {!leadIdLocked && (
            <div className="space-y-1.5">
              <Label>Lead</Label>
              <SearchableSelect
                value={form.watch('leadId')}
                onChange={(val) => form.setValue('leadId', val)}
                placeholder="Search lead by name, phone, or ID"
                options={leads.map((l: LeadResponse) => ({
                  value: l.id,
                  label: l.fullName,
                  sublabel: `${l.phone}${l.displayId ? ` · ${l.displayId}` : ''}`,
                }))}
              />
              {form.formState.errors.leadId && (
                <p className="text-destructive text-xs">
                  {form.formState.errors.leadId.message}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Project</Label>
            <SearchableSelect
              value={form.watch('projectId')}
              onChange={(val) => form.setValue('projectId', val)}
              placeholder="Search project by name or code"
              options={projects.map((p: ProjectResponse) => ({
                value: p.id,
                label: p.name?.trim() || p.code?.trim() || `Project ${p.id.slice(0, 8)}`,
                sublabel: p.code && p.name ? p.code : undefined,
              }))}
            />
            {form.formState.errors.projectId && (
              <p className="text-destructive text-xs">{form.formState.errors.projectId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="scheduledAt">Date & Time</Label>
            <Input id="scheduledAt" type="datetime-local" {...form.register('scheduledAt')} />
            {form.formState.errors.scheduledAt && (
              <p className="text-destructive text-xs">
                {form.formState.errors.scheduledAt.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="durationMinutes">Duration (minutes)</Label>
            <Input id="durationMinutes" type="number" {...form.register('durationMinutes')} />
          </div>

          <div className="space-y-1.5">
            <Label>Executive (primary)</Label>
            <SearchableSelect
              value={form.watch('assignedExecutiveUserId')}
              onChange={(val) => form.setValue('assignedExecutiveUserId', val)}
              placeholder="Search executive by name"
              options={users.map((u: UserResponse) => ({
                value: u.id,
                label: u.fullName,
                sublabel: u.role
                  ? u.role.toString().toLowerCase().replace(/_/g, ' ')
                  : undefined,
              }))}
            />
            {form.formState.errors.assignedExecutiveUserId && (
              <p className="text-destructive text-xs">
                {form.formState.errors.assignedExecutiveUserId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Co-executives (optional)</Label>
            <SearchableMultiSelect
              value={form.watch('assistingUserIds') ?? []}
              onChange={(vals) => form.setValue('assistingUserIds', vals)}
              placeholder="Add team members joining the visit"
              options={users
                .filter((u: UserResponse) => u.id !== form.watch('assignedExecutiveUserId'))
                .map((u: UserResponse) => ({
                  value: u.id,
                  label: u.fullName,
                  sublabel: u.role
                    ? u.role.toString().toLowerCase().replace(/_/g, ' ')
                    : undefined,
                }))}
            />
          </div>

          {conflicts.length > 0 && (
            <div className="border-brand-yellow-300 bg-brand-yellow-50 rounded-lg border p-3">
              <div className="text-brand-yellow-700 flex items-center gap-2 text-sm font-medium">
                <AlertTriangle className="size-4" />
                Scheduling Conflicts
              </div>
              <ul className="mt-1 space-y-1">
                {conflicts.map((c) => (
                  <li key={c.conflictingVisitId} className="text-brand-yellow-600 text-xs">
                    Visit with {c.leadName} at{' '}
                    {new Date(c.conflictingTime).toLocaleString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: 'short',
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="transportRequired"
              {...form.register('transportRequired')}
              className="accent-brand-red-600"
            />
            <Label htmlFor="transportRequired" className="text-sm font-normal">
              Transport required
            </Label>
          </div>

          {form.watch('transportRequired') && (
            <div className="space-y-1.5">
              <Label htmlFor="pickupLocation">Pickup Location</Label>
              <Input
                id="pickupLocation"
                placeholder="e.g. Miyapur Metro Station"
                {...form.register('pickupLocation')}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="attendeesExpected">Attendees Expected</Label>
            <Input
              id="attendeesExpected"
              type="number"
              placeholder="e.g. 3"
              {...form.register('attendeesExpected')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="internalNotes">Internal Notes</Label>
            <textarea
              id="internalNotes"
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              rows={2}
              placeholder="Any notes for the executive..."
              {...form.register('internalNotes')}
            />
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Schedule Visit
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
