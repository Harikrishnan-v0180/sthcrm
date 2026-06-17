'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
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
import type {
  CreateLeadRequest,
  LeadResponse,
  LeadTemperature,
  ProjectResponse,
  UpdateLeadRequest,
} from '@/lib/api/types';

const LEAD_SOURCES = [
  '99acres',
  'MagicBricks',
  'Housing.com',
  'Facebook Lead Ads',
  'Google Ads',
  'Walk-in',
  'Reference',
  'Channel Partner',
  'Cold Call',
  'Website',
  'Other',
];

const BHK_OPTIONS = [
  '1BHK',
  '2BHK',
  '3BHK',
  '4BHK',
  '5BHK',
  'Studio',
  'Duplex',
  'Penthouse',
  'Villa',
  'Plot',
];

const FACING_OPTIONS = [
  { value: 'NORTH', label: 'North' },
  { value: 'SOUTH', label: 'South' },
  { value: 'EAST', label: 'East' },
  { value: 'WEST', label: 'West' },
  { value: 'NORTH_EAST', label: 'North East' },
  { value: 'NORTH_WEST', label: 'North West' },
  { value: 'SOUTH_EAST', label: 'South East' },
  { value: 'SOUTH_WEST', label: 'South West' },
];

const POSSESSION_OPTIONS = ['Immediate', '3 months', '6 months', '1 year', '2 years', '3+ years'];

const TEMPERATURE_OPTIONS: { value: LeadTemperature; label: string }[] = [
  { value: 'hot', label: 'Hot' },
  { value: 'warm', label: 'Warm' },
  { value: 'cold', label: 'Cold' },
];

const schema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  altPhone: z.string().optional(),
  projectId: z.string().optional(),
  assignedToUserId: z.string().optional(),
  source: z.string().optional(),
  budgetMin: z.string().optional(),
  budgetMax: z.string().optional(),
  preferredBhk: z.string().optional(),
  preferredFacing: z.string().optional(),
  possessionTimeline: z.string().optional(),
  temperature: z.string().optional(),
  nextFollowupAt: z.string().optional(),
  tags: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface LeadFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Create mode: pass a CreateLeadRequest. Edit mode: pass an UpdateLeadRequest if `editData` is set. */
  onSubmit: (data: CreateLeadRequest | UpdateLeadRequest) => Promise<void>;
  projects: ProjectResponse[];
  /** Team members shown in the "Assigned To" dropdown. */
  users?: { id: string; fullName: string; role?: string }[];
  /** Pre-select this user as the assignee when creating a new lead. */
  defaultAssigneeId?: string;
  /** Pass an existing lead to switch the drawer to edit mode. */
  editData?: LeadResponse | null;
  /** Optional — when set, an "+ Add new project" button appears beside the project dropdown. */
  onAddNewProject?: () => void;
}

export function LeadFormDrawer({
  open,
  onOpenChange,
  onSubmit,
  projects,
  users = [],
  defaultAssigneeId,
  editData,
  onAddNewProject,
}: LeadFormDrawerProps) {
  const isEdit = Boolean(editData);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      altPhone: '',
      projectId: '',
      assignedToUserId: defaultAssigneeId ?? '',
      source: '',
      budgetMin: '',
      budgetMax: '',
      preferredBhk: '',
      preferredFacing: '',
      possessionTimeline: '',
      temperature: '',
      nextFollowupAt: '',
      tags: '',
    },
  });

  // Re-hydrate the form whenever the drawer opens in edit mode with new data.
  useEffect(() => {
    if (!open) return;
    if (editData) {
      form.reset({
        fullName: editData.fullName ?? '',
        phone: editData.phone ?? '',
        email: editData.email ?? '',
        altPhone: editData.altPhone ?? '',
        projectId: editData.projectId ?? '',
        assignedToUserId: editData.assignedToUserId ?? '',
        source: editData.source ?? '',
        budgetMin: editData.budgetMin != null ? String(editData.budgetMin) : '',
        budgetMax: editData.budgetMax != null ? String(editData.budgetMax) : '',
        preferredBhk: editData.preferredBhk ?? '',
        preferredFacing: editData.preferredFacing ?? '',
        possessionTimeline: editData.possessionTimeline ?? '',
        temperature: editData.temperature ?? '',
        nextFollowupAt: editData.nextFollowupAt
          ? new Date(editData.nextFollowupAt).toISOString().slice(0, 16)
          : '',
        tags: editData.tags?.join(', ') ?? '',
      });
    } else {
      // Reset for a fresh "create" — pre-select the default assignee (usually current user).
      form.reset({
        fullName: '',
        phone: '',
        email: '',
        altPhone: '',
        projectId: '',
        assignedToUserId: defaultAssigneeId ?? '',
        source: '',
        budgetMin: '',
        budgetMax: '',
        preferredBhk: '',
        preferredFacing: '',
        possessionTimeline: '',
        temperature: '',
        nextFollowupAt: '',
        tags: '',
      });
    }
  }, [open, editData, defaultAssigneeId, form]);

  const isSubmitting = form.formState.isSubmitting;

  async function handleSubmit(data: FormValues) {
    const request: CreateLeadRequest = {
      fullName: data.fullName,
      phone: data.phone,
    };
    if (data.email) request.email = data.email;
    if (data.altPhone) request.altPhone = data.altPhone;
    if (data.projectId) request.projectId = data.projectId;
    if (data.assignedToUserId) request.assignedToUserId = data.assignedToUserId;
    if (data.source) request.source = data.source;
    if (data.budgetMin) request.budgetMin = Number(data.budgetMin);
    if (data.budgetMax) request.budgetMax = Number(data.budgetMax);
    if (data.preferredBhk) request.preferredBhk = data.preferredBhk;
    if (data.preferredFacing) request.preferredFacing = data.preferredFacing;
    if (data.possessionTimeline) request.possessionTimeline = data.possessionTimeline;
    if (data.temperature) request.temperature = data.temperature as LeadTemperature;
    if (data.nextFollowupAt) {
      request.nextFollowupAt = new Date(data.nextFollowupAt).toISOString();
    }
    if (data.tags) {
      request.tags = data.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }
    await onSubmit(request);
    form.reset();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      form.reset();
    }
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit Lead' : 'Add Lead'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update lead details.' : 'Create a new lead in the system.'}
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          {/* Contact Details */}
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" placeholder="e.g. Ramesh Kumar" {...form.register('fullName')} />
            {form.formState.errors.fullName && (
              <p className="text-destructive text-xs">{form.formState.errors.fullName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91XXXXXXXXXX"
                {...form.register('phone')}
              />
              {form.formState.errors.phone && (
                <p className="text-destructive text-xs">{form.formState.errors.phone.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="altPhone">Alt Phone</Label>
              <Input id="altPhone" {...form.register('altPhone')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...form.register('email')} />
            {form.formState.errors.email && (
              <p className="text-destructive text-xs">{form.formState.errors.email.message}</p>
            )}
          </div>

          {/* Classification */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Project</Label>
              {onAddNewProject && (
                <button
                  type="button"
                  onClick={onAddNewProject}
                  className="text-brand-red-600 hover:text-brand-red-700 text-xs font-medium"
                >
                  + Add new project
                </button>
              )}
            </div>
            <Select
              value={form.watch('projectId') ?? ''}
              onValueChange={(val) => {
                if (val) form.setValue('projectId', val === 'none' ? '' : val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select project">
                  {(() => {
                    const id = form.watch('projectId');
                    if (!id) return null;
                    const selected = projects.find((p) => p.id === id);
                    return selected?.name?.trim() || 'Select project';
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name?.trim() || p.code?.trim() || `Project ${p.id.slice(0, 8)}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Assigned To */}
          {users.length > 0 && (
            <div className="space-y-1.5">
              <Label>Assigned To</Label>
              <Select
                value={form.watch('assignedToUserId') ?? ''}
                onValueChange={(val) =>
                  form.setValue(
                    'assignedToUserId',
                    !val || val === 'unassigned' ? '' : val
                  )
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Assign to team member">
                    {(() => {
                      const id = form.watch('assignedToUserId');
                      if (!id) return null;
                      const selected = users.find((u) => u.id === id);
                      return selected?.fullName || 'Assign to team member';
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.fullName}
                      {u.role ? ` · ${u.role.toLowerCase().replace(/_/g, ' ')}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select
                value={form.watch('source') ?? ''}
                onValueChange={(val) => {
                  if (val) form.setValue('source', val === 'none' ? '' : val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No source</SelectItem>
                  {LEAD_SOURCES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Temperature</Label>
              <Select
                value={form.watch('temperature') ?? ''}
                onValueChange={(val) => {
                  if (val) form.setValue('temperature', val === 'none' ? '' : val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select temp" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not set</SelectItem>
                  {TEMPERATURE_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Preferences */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="budgetMin">Budget Min (paise)</Label>
              <Input
                id="budgetMin"
                type="number"
                placeholder="e.g. 5000000"
                {...form.register('budgetMin')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budgetMax">Budget Max (paise)</Label>
              <Input
                id="budgetMax"
                type="number"
                placeholder="e.g. 10000000"
                {...form.register('budgetMax')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Preferred BHK</Label>
              <Select
                value={form.watch('preferredBhk') ?? ''}
                onValueChange={(val) => {
                  if (val) form.setValue('preferredBhk', val === 'none' ? '' : val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select BHK" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Any</SelectItem>
                  {BHK_OPTIONS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Facing</Label>
              <Select
                value={form.watch('preferredFacing') ?? ''}
                onValueChange={(val) => {
                  if (val) form.setValue('preferredFacing', val === 'none' ? '' : val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select facing" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Any</SelectItem>
                  {FACING_OPTIONS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Possession Timeline</Label>
            <Select
              value={form.watch('possessionTimeline') ?? ''}
              onValueChange={(val) => {
                if (val) form.setValue('possessionTimeline', val === 'none' ? '' : val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select timeline" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not specified</SelectItem>
                {POSSESSION_OPTIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Follow-up */}
          <div className="space-y-1.5">
            <Label htmlFor="nextFollowupAt">Next Follow-up</Label>
            <Input id="nextFollowupAt" type="datetime-local" {...form.register('nextFollowupAt')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tags">Tags</Label>
            <Input id="tags" placeholder="e.g. premium, NRI, investor" {...form.register('tags')} />
            <p className="text-xs text-neutral-500">Comma-separated</p>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Lead'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
