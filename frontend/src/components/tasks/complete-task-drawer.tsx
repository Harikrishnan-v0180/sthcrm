'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { tasksApi } from '@/lib/api/client';
import type { TaskType } from '@/lib/api/types';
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
  completionNotes: z.string().min(1, 'Completion notes are required'),
  nextTaskType: z.string().min(1, 'Next task type is required'),
  nextTaskTitle: z.string().optional(),
  nextTaskScheduledFor: z.string().min(1, 'Next scheduled time is required'),
  nextTaskDueBy: z.string().min(1, 'Next due date is required'),
  nextTaskDescription: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CompleteTaskDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  taskTitle: string;
}

export function CompleteTaskDrawer({
  open,
  onOpenChange,
  taskId,
  taskTitle,
}: CompleteTaskDrawerProps) {
  const queryClient = useQueryClient();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      completionNotes: '',
      nextTaskType: '',
      nextTaskTitle: '',
      nextTaskScheduledFor: '',
      nextTaskDueBy: '',
      nextTaskDescription: '',
    },
  });

  const completeMutation = useMutation({
    mutationFn: (data: FormValues) =>
      tasksApi.complete(taskId, {
        completionNotes: data.completionNotes,
        nextTaskType: data.nextTaskType as TaskType,
        nextTaskScheduledFor: new Date(data.nextTaskScheduledFor).toISOString(),
        nextTaskDueBy: new Date(data.nextTaskDueBy).toISOString(),
        nextTaskTitle: data.nextTaskTitle || undefined,
        nextTaskDescription: data.nextTaskDescription || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-day'] });
      queryClient.invalidateQueries({ queryKey: ['overdue-count'] });
      queryClient.invalidateQueries({ queryKey: ['lead'] });
      toast.success('Task completed, next follow-up created');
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
          <SheetTitle>Complete Task</SheetTitle>
          <SheetDescription>
            Completing &ldquo;{taskTitle}&rdquo;. You must schedule the next follow-up action.
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit((data) => completeMutation.mutate(data))}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          {/* Completion notes */}
          <div className="space-y-1.5">
            <Label htmlFor="completionNotes">Completion Notes</Label>
            <textarea
              id="completionNotes"
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              rows={3}
              placeholder="What was discussed? Any key outcomes?"
              {...form.register('completionNotes')}
            />
            {form.formState.errors.completionNotes && (
              <p className="text-destructive text-xs">
                {form.formState.errors.completionNotes.message}
              </p>
            )}
          </div>

          {/* Next Action Section */}
          <div className="border-brand-red-200 bg-brand-red-50/30 rounded-lg border p-4">
            <p className="text-brand-red-700 text-sm font-semibold">Next Follow-up (Required)</p>
            <p className="text-brand-red-600 mt-0.5 text-xs">
              Every completed task must have a next action scheduled.
            </p>

            <div className="mt-3 flex flex-col gap-3">
              <div className="space-y-1.5">
                <Label>Next Task Type</Label>
                <Select
                  value={form.watch('nextTaskType')}
                  onValueChange={(val) => {
                    if (val) form.setValue('nextTaskType', val);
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
                {form.formState.errors.nextTaskType && (
                  <p className="text-destructive text-xs">
                    {form.formState.errors.nextTaskType.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nextTaskTitle">Title (optional)</Label>
                <Input
                  id="nextTaskTitle"
                  placeholder="e.g. Follow up on pricing"
                  {...form.register('nextTaskTitle')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nextTaskScheduledFor">Scheduled For</Label>
                <Input
                  id="nextTaskScheduledFor"
                  type="datetime-local"
                  {...form.register('nextTaskScheduledFor')}
                />
                {form.formState.errors.nextTaskScheduledFor && (
                  <p className="text-destructive text-xs">
                    {form.formState.errors.nextTaskScheduledFor.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nextTaskDueBy">Due By</Label>
                <Input
                  id="nextTaskDueBy"
                  type="datetime-local"
                  {...form.register('nextTaskDueBy')}
                />
                {form.formState.errors.nextTaskDueBy && (
                  <p className="text-destructive text-xs">
                    {form.formState.errors.nextTaskDueBy.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nextTaskDescription">Description (optional)</Label>
                <textarea
                  id="nextTaskDescription"
                  className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
                  rows={2}
                  placeholder="Additional details for the next task..."
                  {...form.register('nextTaskDescription')}
                />
              </div>
            </div>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={completeMutation.isPending}>
              {completeMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Complete & Schedule Next
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
