'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { leadsApi } from '@/lib/api/client';
import type { LeadResponse, UserResponse } from '@/lib/api/types';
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
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';

interface ReassignLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: LeadResponse | null;
  users: UserResponse[];
  getUserName?: (id: string | null) => string;
}

export function ReassignLeadDialog({
  open,
  onOpenChange,
  lead,
  users,
  getUserName,
}: ReassignLeadDialogProps) {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('');
  const [reason, setReason] = useState('');

  const isAlreadyAssigned = Boolean(lead?.assignedToUserId);
  const title = isAlreadyAssigned ? 'Reassign Lead' : 'Assign Lead';

  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setUserId(lead?.assignedToUserId ?? '');
      setReason('');
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open, lead]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!lead) throw new Error('No lead selected');
      return leadsApi.assign(lead.id, {
        assignToUserId: userId,
        reason: reason.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead'] });
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      toast.success(isAlreadyAssigned ? 'Lead reassigned' : 'Lead assigned');
      onOpenChange(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const sameAsBefore = lead?.assignedToUserId === userId;
  const previousName = isAlreadyAssigned
    ? getUserName?.(lead?.assignedToUserId ?? null) ?? 'previous owner'
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {isAlreadyAssigned
              ? `${lead?.fullName} is currently with ${previousName}. Choose a new owner.`
              : `Pick a team member to own ${lead?.fullName}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Assign to</Label>
            <SearchableSelect
              value={userId}
              onChange={setUserId}
              placeholder="Search team member by name"
              options={users.map((u) => ({
                value: u.id,
                label: u.fullName,
                sublabel: u.role
                  ? u.role.toString().toLowerCase().replace(/_/g, ' ')
                  : undefined,
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reassign-reason">Reason (optional)</Label>
            <textarea
              id="reassign-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="Why is this lead changing hands?"
              className="focus:border-indigo-400 focus:ring-indigo-500/20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:ring-2 focus:outline-none"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={!userId || sameAsBefore || mutation.isPending}
          >
            {mutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isAlreadyAssigned ? 'Reassign' : 'Assign'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
