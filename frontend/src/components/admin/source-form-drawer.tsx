'use client';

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
import type { CreateSourceRequest, SourceType, AssigneeRule } from '@/lib/api/types';

const SOURCE_TYPES: { value: SourceType; label: string }[] = [
  { value: 'portal', label: 'Portal' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'paid_ads', label: 'Paid Ads' },
  { value: 'organic', label: 'Organic' },
  { value: 'offline', label: 'Offline' },
  { value: 'referral', label: 'Referral' },
  { value: 'channel_partner', label: 'Channel Partner' },
  { value: 'other', label: 'Other' },
];

const ASSIGNEE_RULES: { value: AssigneeRule; label: string }[] = [
  { value: 'round_robin', label: 'Round Robin' },
  { value: 'manager_choice', label: 'Manager Choice' },
  { value: 'specific_user', label: 'Specific User' },
];

const schema = z.object({
  name: z.string().min(1, 'Source name is required'),
  type: z.string().min(1, 'Source type is required'),
  defaultAssigneeRule: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface SourceFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateSourceRequest) => Promise<void>;
}

export function SourceFormDrawer({ open, onOpenChange, onSubmit }: SourceFormDrawerProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      type: 'portal',
      defaultAssigneeRule: 'round_robin',
    },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function handleSubmit(data: FormValues) {
    const request: CreateSourceRequest = {
      name: data.name,
      type: data.type as SourceType,
      isActive: true,
    };
    if (data.defaultAssigneeRule) {
      request.defaultAssigneeRule = data.defaultAssigneeRule as AssigneeRule;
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
          <SheetTitle>Add Source</SheetTitle>
          <SheetDescription>Create a new lead source for webhook intake.</SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Source Name</Label>
            <Input id="name" placeholder="e.g. 99acres" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select
              value={form.watch('type') ?? 'portal'}
              onValueChange={(val) => {
                if (val) form.setValue('type', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_TYPES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Default Assignee Rule</Label>
            <Select
              value={form.watch('defaultAssigneeRule') ?? 'round_robin'}
              onValueChange={(val) => {
                if (val) form.setValue('defaultAssigneeRule', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select rule" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNEE_RULES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Create Source
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
