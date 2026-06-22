'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { visitsApi } from '@/lib/api/client';
import { extractErrorMessage } from '@/components/leads/lead-config';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface RescheduleVisitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visitId: string;
  currentScheduledAt: string;
  onRescheduled?: (newVisitId: string) => void;
}

/** Converts an ISO string into the value format expected by <input type="datetime-local">. */
function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RescheduleVisitDialog({
  open,
  onOpenChange,
  visitId,
  currentScheduledAt,
  onRescheduled,
}: RescheduleVisitDialogProps) {
  const queryClient = useQueryClient();
  const [newScheduledAt, setNewScheduledAt] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setNewScheduledAt(toDatetimeLocalValue(currentScheduledAt));
      setReason('');
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open, currentScheduledAt]);

  const mutation = useMutation({
    mutationFn: () =>
      visitsApi.reschedule(visitId, {
        newScheduledAt: new Date(newScheduledAt).toISOString(),
        reason: reason || 'Rescheduled by user',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['visits'] });
      queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
      toast.success('Visit rescheduled');
      onOpenChange(false);
      if (onRescheduled) onRescheduled(res.data.id);
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  function handleSubmit() {
    if (!newScheduledAt) {
      toast.error('Pick a new date and time');
      return;
    }
    const next = new Date(newScheduledAt);
    if (Number.isNaN(next.getTime())) {
      toast.error('Invalid date');
      return;
    }
    if (next.getTime() < Date.now()) {
      toast.error('New date must be in the future');
      return;
    }
    mutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule visit</DialogTitle>
          <DialogDescription>
            Pick a new date and time. The customer will be re-notified.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-scheduled-at">New date &amp; time</Label>
            <Input
              id="new-scheduled-at"
              type="datetime-local"
              value={newScheduledAt}
              onChange={(e) => setNewScheduledAt(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Input
              id="reason"
              placeholder="e.g. Customer requested afternoon"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Reschedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
