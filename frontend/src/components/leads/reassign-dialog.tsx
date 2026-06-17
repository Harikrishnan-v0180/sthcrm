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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { AssignLeadRequest, UserResponse } from '@/lib/api/types';

interface ReassignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: AssignLeadRequest) => Promise<void>;
  users: UserResponse[];
  currentAssigneeId: string | null;
}

export function ReassignDialog({
  open,
  onOpenChange,
  onSubmit,
  users,
  currentAssigneeId,
}: ReassignDialogProps) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableUsers = users.filter((u) => u.id !== currentAssigneeId);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedUserId('');
      setReason('');
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (!selectedUserId) return;
    setIsSubmitting(true);
    try {
      const data: AssignLeadRequest = { assignToUserId: selectedUserId };
      if (reason.trim()) data.reason = reason.trim();
      await onSubmit(data);
      setSelectedUserId('');
      setReason('');
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reassign Lead</DialogTitle>
          <DialogDescription>Select a team member to assign this lead to.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-neutral-700">Assign to</label>
            <Select
              value={selectedUserId}
              onValueChange={(val) => {
                if (val) setSelectedUserId(val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a user" />
              </SelectTrigger>
              <SelectContent>
                {availableUsers.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-neutral-700">
              Reason <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              className="focus:border-brand-red-500 focus:ring-brand-red-500/20 min-h-[80px] w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
              placeholder="Why are you reassigning this lead?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !selectedUserId}>
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            Reassign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
