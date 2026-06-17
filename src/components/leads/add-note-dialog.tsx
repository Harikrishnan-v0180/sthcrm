'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface AddNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (noteText: string) => Promise<void>;
}

export function AddNoteDialog({ open, onOpenChange, onSubmit }: AddNoteDialogProps) {
  const [noteText, setNoteText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setNoteText('');
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (!noteText.trim()) return;
    setIsSubmitting(true);
    try {
      await onSubmit(noteText.trim());
      setNoteText('');
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Note</DialogTitle>
          <DialogDescription>Add a note to this lead.</DialogDescription>
        </DialogHeader>
        <textarea
          className="focus:border-brand-red-500 focus:ring-brand-red-500/20 min-h-[120px] w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
          placeholder="Type your note here..."
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !noteText.trim()}>
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            Add Note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
