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
  CampaignResponse,
  CampaignStatus,
  CreateCampaignRequest,
  SourceResponse,
  UpdateCampaignRequest,
} from '@/lib/api/types';

const CAMPAIGN_STATUSES: { value: CampaignStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
];

const schema = z.object({
  name: z.string().min(1, 'Campaign name is required'),
  sourceId: z.string().min(1, 'Source is required'),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  budget: z.string().optional(),
  costPerLeadEstimated: z.string().optional(),
  targetLeadCount: z.string().optional(),
  targetConversionRate: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CampaignFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateCampaignRequest | UpdateCampaignRequest) => Promise<void>;
  sources: SourceResponse[];
  /** Pass an existing campaign to switch the drawer to edit mode. */
  editData?: CampaignResponse | null;
  /** Pre-select a source when opening in create mode. */
  defaultSourceId?: string;
}

export function CampaignFormDrawer({
  open,
  onOpenChange,
  onSubmit,
  sources,
  editData,
  defaultSourceId,
}: CampaignFormDrawerProps) {
  const isEdit = Boolean(editData);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      sourceId: defaultSourceId ?? '',
      status: 'active',
      startDate: '',
      endDate: '',
      budget: '',
      costPerLeadEstimated: '',
      targetLeadCount: '',
      targetConversionRate: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editData) {
      form.reset({
        name: editData.name ?? '',
        sourceId: editData.sourceId ?? '',
        status: editData.status ?? 'active',
        startDate: editData.startDate ?? '',
        endDate: editData.endDate ?? '',
        budget: editData.budget != null ? String(editData.budget) : '',
        costPerLeadEstimated:
          editData.costPerLeadEstimated != null
            ? String(editData.costPerLeadEstimated)
            : '',
        targetLeadCount:
          editData.targetLeadCount != null ? String(editData.targetLeadCount) : '',
        targetConversionRate:
          editData.targetConversionRate != null
            ? String(editData.targetConversionRate)
            : '',
      });
    } else {
      form.reset({
        name: '',
        sourceId: defaultSourceId ?? '',
        status: 'active',
        startDate: '',
        endDate: '',
        budget: '',
        costPerLeadEstimated: '',
        targetLeadCount: '',
        targetConversionRate: '',
      });
    }
  }, [open, editData, defaultSourceId, form]);

  const isSubmitting = form.formState.isSubmitting;

  async function handleSubmit(data: FormValues) {
    if (isEdit) {
      // PATCH — sourceId excluded (backend rejects moving a campaign between sources).
      const patch: UpdateCampaignRequest = {};
      if (data.name) patch.name = data.name;
      if (data.status) patch.status = data.status as CampaignStatus;
      patch.startDate = data.startDate || undefined;
      patch.endDate = data.endDate || undefined;
      patch.budget = data.budget ? Number(data.budget) : undefined;
      patch.costPerLeadEstimated = data.costPerLeadEstimated
        ? Number(data.costPerLeadEstimated)
        : undefined;
      patch.targetLeadCount = data.targetLeadCount ? Number(data.targetLeadCount) : undefined;
      patch.targetConversionRate = data.targetConversionRate
        ? Number(data.targetConversionRate)
        : undefined;
      await onSubmit(patch);
    } else {
      const request: CreateCampaignRequest = {
        sourceId: data.sourceId,
        name: data.name,
      };
      if (data.status) request.status = data.status as CampaignStatus;
      if (data.startDate) request.startDate = data.startDate;
      if (data.endDate) request.endDate = data.endDate;
      if (data.budget) request.budget = Number(data.budget);
      if (data.costPerLeadEstimated) request.costPerLeadEstimated = Number(data.costPerLeadEstimated);
      if (data.targetLeadCount) request.targetLeadCount = Number(data.targetLeadCount);
      if (data.targetConversionRate)
        request.targetConversionRate = Number(data.targetConversionRate);
      await onSubmit(request);
    }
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
          <SheetTitle>{isEdit ? 'Edit Campaign' : 'Add Campaign'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update campaign details.' : 'Create a new campaign linked to a source.'}
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Campaign Name</Label>
            <Input id="name" placeholder="e.g. Summer 2026 Campaign" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Source</Label>
            <Select
              value={form.watch('sourceId')}
              onValueChange={(val) => {
                if (val) form.setValue('sourceId', val);
              }}
              disabled={isEdit}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent>
                {sources.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEdit && (
              <p className="text-xs text-slate-500">
                Source can&apos;t change — it would orphan already-routed lead attribution.
              </p>
            )}
            {form.formState.errors.sourceId && !isEdit && (
              <p className="text-destructive text-xs">{form.formState.errors.sourceId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={form.watch('status') ?? 'active'}
              onValueChange={(val) => {
                if (val) form.setValue('status', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {CAMPAIGN_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="startDate">Start Date</Label>
              <Input id="startDate" type="date" {...form.register('startDate')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endDate">End Date</Label>
              <Input id="endDate" type="date" {...form.register('endDate')} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="budget">Budget (paise)</Label>
              <Input
                id="budget"
                type="number"
                placeholder="e.g. 5000000"
                {...form.register('budget')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="costPerLeadEstimated">Cost/Lead (paise)</Label>
              <Input
                id="costPerLeadEstimated"
                type="number"
                placeholder="e.g. 50000"
                {...form.register('costPerLeadEstimated')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="targetLeadCount">Target Leads</Label>
              <Input
                id="targetLeadCount"
                type="number"
                placeholder="e.g. 100"
                {...form.register('targetLeadCount')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="targetConversionRate">Conversion Rate %</Label>
              <Input
                id="targetConversionRate"
                type="number"
                step="0.01"
                placeholder="e.g. 5.00"
                {...form.register('targetConversionRate')}
              />
            </div>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Campaign'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
