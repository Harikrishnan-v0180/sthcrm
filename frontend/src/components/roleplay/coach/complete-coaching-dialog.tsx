'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CheckCircle, Loader2 } from 'lucide-react';

interface CompleteCoachingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isCompleting?: boolean;
  hasRetry: boolean;
}

export function CompleteCoachingDialog({
  open,
  onOpenChange,
  onConfirm,
  isCompleting,
  hasRetry,
}: CompleteCoachingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <div className="mb-3 flex justify-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-violet-50">
              <CheckCircle className="size-6 text-violet-600" />
            </div>
          </div>
          <DialogTitle className="text-center text-base font-semibold text-neutral-900">
            Complete Coaching Session?
          </DialogTitle>
          <DialogDescription className="text-center text-sm text-neutral-500">
            {hasRetry
              ? 'Your improvement has been saved. The coaching session will be marked as complete.'
              : 'Are you sure you want to end this coaching session? You can always return to it later.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isCompleting}
            className="flex-1"
          >
            Continue Coaching
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isCompleting}
            className="flex-1 bg-violet-600 text-white hover:bg-violet-700"
          >
            {isCompleting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Completing…
              </>
            ) : (
              'Complete Session'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
