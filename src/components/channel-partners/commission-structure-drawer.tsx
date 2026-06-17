'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { channelPartnersApi, projectsApi } from '@/lib/api/client';
import type { ProjectResponse, CommissionType, CommissionPayableOn } from '@/lib/api/types';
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

const schema = z.object({
  projectId: z.string().min(1, 'Project is required'),
  commissionType: z.string().min(1, 'Commission type is required'),
  commissionValue: z.string().min(1, 'Commission value is required'),
  payableOn: z.string().min(1, 'Payable on is required'),
  effectiveFrom: z.string().min(1, 'Effective from is required'),
  effectiveTo: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CommissionStructureDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelPartnerId: string;
}

export function CommissionStructureDrawer({
  open,
  onOpenChange,
  channelPartnerId,
}: CommissionStructureDrawerProps) {
  const queryClient = useQueryClient();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      projectId: '',
      commissionType: '',
      commissionValue: '',
      payableOn: '',
      effectiveFrom: '',
      effectiveTo: '',
    },
  });

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
    enabled: open,
  });

  const projects = projectsPage?.content ?? [];

  const createMutation = useMutation({
    mutationFn: (data: FormValues) =>
      channelPartnersApi.createStructure(channelPartnerId, {
        channelPartnerId,
        projectId: data.projectId,
        commissionType: data.commissionType as CommissionType,
        commissionValue: parseFloat(data.commissionValue),
        payableOn: data.payableOn as CommissionPayableOn,
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cp-structures', channelPartnerId] });
      toast.success('Commission structure created');
      form.reset();
      onOpenChange(false);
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
          <SheetTitle>Add Commission Structure</SheetTitle>
          <SheetDescription>Define commission terms for a project.</SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select
              value={form.watch('projectId')}
              onValueChange={(val) => {
                if (val) form.setValue('projectId', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p: ProjectResponse) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.projectId && (
              <p className="text-destructive text-xs">{form.formState.errors.projectId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Commission Type</Label>
            <Select
              value={form.watch('commissionType')}
              onValueChange={(val) => {
                if (val) form.setValue('commissionType', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">Percentage (%)</SelectItem>
                <SelectItem value="fixed">Fixed Amount</SelectItem>
              </SelectContent>
            </Select>
            {form.formState.errors.commissionType && (
              <p className="text-destructive text-xs">
                {form.formState.errors.commissionType.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="commissionValue">
              {form.watch('commissionType') === 'percentage' ? 'Percentage Value' : 'Fixed Amount'}
            </Label>
            <Input
              id="commissionValue"
              type="number"
              step="0.01"
              placeholder={
                form.watch('commissionType') === 'percentage' ? 'e.g. 2.5' : 'e.g. 50000'
              }
              {...form.register('commissionValue')}
            />
            {form.formState.errors.commissionValue && (
              <p className="text-destructive text-xs">
                {form.formState.errors.commissionValue.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Payable On</Label>
            <Select
              value={form.watch('payableOn')}
              onValueChange={(val) => {
                if (val) form.setValue('payableOn', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select milestone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="booking">On Booking</SelectItem>
                <SelectItem value="registration">On Registration</SelectItem>
                <SelectItem value="possession">On Possession</SelectItem>
              </SelectContent>
            </Select>
            {form.formState.errors.payableOn && (
              <p className="text-destructive text-xs">{form.formState.errors.payableOn.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="effectiveFrom">Effective From</Label>
            <Input id="effectiveFrom" type="date" {...form.register('effectiveFrom')} />
            {form.formState.errors.effectiveFrom && (
              <p className="text-destructive text-xs">
                {form.formState.errors.effectiveFrom.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="effectiveTo">Effective To (optional)</Label>
            <Input id="effectiveTo" type="date" {...form.register('effectiveTo')} />
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Add Structure
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
