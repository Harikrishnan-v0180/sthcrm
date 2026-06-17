'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { pipelineApi } from '@/lib/api/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface LossReasonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stageName: string;
  onConfirm: (reason: string) => Promise<void>;
}

export function LossReasonModal({
  open,
  onOpenChange,
  stageName,
  onConfirm,
}: LossReasonModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: lossReasons = [] } = useQuery({
    queryKey: ['loss-reasons'],
    queryFn: () => pipelineApi.lossReasons().then((res) => res.data),
    enabled: open,
  });

  async function handleConfirm() {
    if (!selectedReason) return;
    setIsSubmitting(true);
    try {
      const reason = additionalNotes ? `${selectedReason} - ${additionalNotes}` : selectedReason;
      await onConfirm(reason);
      setSelectedReason('');
      setAdditionalNotes('');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSelectedReason('');
      setAdditionalNotes('');
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Move to {stageName}</DialogTitle>
          <DialogDescription>
            Select a reason for marking this lead as {stageName.toLowerCase()}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {lossReasons.map((r) => (
            <label
              key={r.id}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                selectedReason === r.name
                  ? 'border-brand-red-500 bg-brand-red-50'
                  : 'border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <input
                type="radio"
                name="loss-reason"
                value={r.name}
                checked={selectedReason === r.name}
                onChange={() => setSelectedReason(r.name)}
                className="accent-brand-red-600"
              />
              <div>
                <p className="text-sm font-medium text-neutral-900">{r.name}</p>
                {r.category && <p className="text-xs text-neutral-500">{r.category}</p>}
              </div>
            </label>
          ))}
        </div>

        <div>
          <textarea
            className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
            placeholder="Additional notes (optional)"
            rows={2}
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
          />
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!selectedReason || isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
