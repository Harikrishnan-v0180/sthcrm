'use client';

import { useEffect, useState } from 'react';
import { Loader2, SkipForward, CalendarClock } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import type { TaskResponse } from '@/lib/api/types';

interface SkipTaskDialogProps {
  task: TaskResponse | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (taskId: string, reason: string) => void;
}

export function SkipTaskDialog({ task, isPending, onClose, onConfirm }: SkipTaskDialogProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!task) setReason('');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [task]);

  return (
    <Dialog open={!!task} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="bg-slate-100 text-slate-600 mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
            <SkipForward className="size-5" />
          </div>
          <DialogTitle className="text-center">Skip task</DialogTitle>
          <DialogDescription className="text-center">
            {task ? (
              <>
                Skipping <span className="font-medium text-slate-700">{task.title}</span>. A
                short reason is required so the lead&rsquo;s timeline stays accurate.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="skip-reason">Reason</Label>
          <Textarea
            id="skip-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Customer requested to be contacted next month"
            autoFocus
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            disabled={!reason.trim() || isPending}
            onClick={() => task && onConfirm(task.id, reason.trim())}
          >
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Skip task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RescheduleTaskDialogProps {
  task: TaskResponse | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (
    taskId: string,
    payload: { newScheduledFor: string; newDueBy: string; reason?: string },
  ) => void;
}

function toLocalInput(iso: string): string {
  // Convert ISO → "YYYY-MM-DDTHH:mm" suitable for <input type="datetime-local">.
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RescheduleTaskDialog({
  task,
  isPending,
  onClose,
  onConfirm,
}: RescheduleTaskDialogProps) {
  const [scheduledFor, setScheduledFor] = useState('');
  const [dueBy, setDueBy] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (task) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setScheduledFor(toLocalInput(task.scheduledFor));
      setDueBy(toLocalInput(task.dueBy));
      setReason('');
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [task]);

  return (
    <Dialog open={!!task} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="bg-info-50 text-info-600 mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
            <CalendarClock className="size-5" />
          </div>
          <DialogTitle className="text-center">Reschedule task</DialogTitle>
          <DialogDescription className="text-center">
            {task ? (
              <>
                Pick a new time for{' '}
                <span className="font-medium text-slate-700">{task.title}</span>.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reschedule-scheduled">Scheduled for</Label>
            <Input
              id="reschedule-scheduled"
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reschedule-due">Due by</Label>
            <Input
              id="reschedule-due"
              type="datetime-local"
              value={dueBy}
              onChange={(e) => setDueBy(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reschedule-reason">Reason (optional)</Label>
          <Input
            id="reschedule-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why rescheduling?"
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            disabled={!scheduledFor || !dueBy || isPending}
            onClick={() =>
              task &&
              onConfirm(task.id, {
                newScheduledFor: new Date(scheduledFor).toISOString(),
                newDueBy: new Date(dueBy).toISOString(),
                reason: reason.trim() || undefined,
              })
            }
          >
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Reschedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
