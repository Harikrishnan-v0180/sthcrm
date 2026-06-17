'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Star } from 'lucide-react';
import { visitsApi } from '@/lib/api/client';
import type { VisitOutcome } from '@/lib/api/types';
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

const OUTCOMES: { value: VisitOutcome; label: string }[] = [
  { value: 'booked', label: 'Booked' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'will_revisit', label: 'Will Revisit' },
  { value: 'undecided', label: 'Undecided' },
];

const schema = z.object({
  attendeesActual: z.string().optional(),
  customerFeedbackText: z.string().optional(),
  outcome: z.string().min(1, 'Outcome is required'),
  nextAction: z.string().optional(),
  nextActionDate: z.string().optional(),
  internalNotes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CompleteVisitDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visitId: string;
}

export function CompleteVisitDrawer({ open, onOpenChange, visitId }: CompleteVisitDrawerProps) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(0);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      attendeesActual: '',
      customerFeedbackText: '',
      outcome: '',
      nextAction: '',
      nextActionDate: '',
      internalNotes: '',
    },
  });

  const completeMutation = useMutation({
    mutationFn: (data: FormValues) =>
      visitsApi.complete(visitId, {
        attendeesActual: data.attendeesActual ? Number(data.attendeesActual) : undefined,
        customerFeedbackText: data.customerFeedbackText || undefined,
        customerRating: rating > 0 ? rating : undefined,
        outcome: data.outcome as VisitOutcome,
        nextAction: data.nextAction || undefined,
        nextActionDate: data.nextActionDate || undefined,
        internalNotes: data.internalNotes || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visits'] });
      queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      toast.success('Visit completed');
      form.reset();
      setRating(0);
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      form.reset();
      setRating(0);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Complete Visit</SheetTitle>
          <SheetDescription>Record the outcome and feedback from this site visit.</SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit((data) => completeMutation.mutate(data))}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="attendeesActual">Attendees (Actual)</Label>
            <Input
              id="attendeesActual"
              type="number"
              placeholder="e.g. 2"
              {...form.register('attendeesActual')}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Customer Rating</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="transition-colors"
                >
                  <Star
                    className={`size-6 ${
                      star <= rating
                        ? 'fill-brand-yellow-400 text-brand-yellow-400'
                        : 'text-neutral-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="customerFeedbackText">Customer Feedback</Label>
            <textarea
              id="customerFeedbackText"
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              rows={3}
              placeholder="What did the customer say?"
              {...form.register('customerFeedbackText')}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Outcome</Label>
            <Select
              value={form.watch('outcome')}
              onValueChange={(val) => {
                if (val) form.setValue('outcome', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select outcome" />
              </SelectTrigger>
              <SelectContent>
                {OUTCOMES.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.outcome && (
              <p className="text-destructive text-xs">{form.formState.errors.outcome.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nextAction">Next Action</Label>
            <Input
              id="nextAction"
              placeholder="e.g. Send quotation"
              {...form.register('nextAction')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nextActionDate">Next Action Date</Label>
            <Input id="nextActionDate" type="date" {...form.register('nextActionDate')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="internalNotes">Internal Notes</Label>
            <textarea
              id="internalNotes"
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              rows={2}
              placeholder="Any internal notes..."
              {...form.register('internalNotes')}
            />
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={completeMutation.isPending}>
              {completeMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Complete Visit
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
