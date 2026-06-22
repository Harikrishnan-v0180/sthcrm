'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { telephonyApi } from '@/lib/api/client';
import type { CallDisposition, CallLogResponse } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const DISPOSITION_OPTIONS: { value: CallDisposition; label: string }[] = [
  { value: 'connected', label: 'Connected' },
  { value: 'not_connected', label: 'Not Connected' },
  { value: 'wrong_number', label: 'Wrong Number' },
  { value: 'busy', label: 'Busy' },
  { value: 'not_interested', label: 'Not Interested' },
];

export function DispositionDialog({
  open,
  onOpenChange,
  call,
  suggestedDisposition,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  call: CallLogResponse | null;
  suggestedDisposition?: CallDisposition;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<CallDisposition | null>(suggestedDisposition ?? null);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open && suggestedDisposition) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setSelected(suggestedDisposition);
      /* eslint-enable react-hooks/set-state-in-effect */
    } else if (!open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setSelected(null);
      setNotes('');
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open, suggestedDisposition]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!call || !selected) throw new Error('Missing data');
      return telephonyApi.setDisposition(call.id, {
        disposition: selected,
        dispositionNotes: notes || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-calls'] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline'] });
      toast.success('Disposition set');
      onOpenChange(false);
      setSelected(null);
      setNotes('');
    },
    onError: () => {
      toast.error('Failed to set disposition');
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Call Disposition</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Disposition</Label>
            <div className="grid grid-cols-2 gap-2">
              {DISPOSITION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelected(opt.value)}
                  className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                    selected === opt.value
                      ? 'border-neutral-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                  {suggestedDisposition === opt.value && (
                    <span className="ml-1 text-xs opacity-70">AI</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about the call..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={!selected || mutation.isPending}
          >
            {mutation.isPending ? 'Saving...' : 'Save Disposition'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
