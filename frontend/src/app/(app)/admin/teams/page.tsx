'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Users as UsersIcon, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { usersApi } from '@/lib/api/client';
import type {
  CreateTeamRequest,
  TeamResponse,
  UpdateTeamRequest,
  UserResponse,
} from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

export default function TeamsPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TeamResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeamResponse | null>(null);

  const { data: teams = [], isLoading } = useQuery({
    queryKey: ['teams'],
    queryFn: () => usersApi.listTeams().then((res) => res.data),
  });

  // Users list — used to resolve manager names + populate the dropdown
  // in the form. Filter to roles that could plausibly manage a team.
  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200, status: 'active' }],
    queryFn: () =>
      usersApi.list({ page: 0, size: 200, status: 'active' }).then((res) => res.data),
  });
  const users = usersPage?.content ?? [];
  const usersById = new Map(users.map((u) => [u.id, u]));

  const createMutation = useMutation({
    mutationFn: (data: CreateTeamRequest) => usersApi.createTeam(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      setFormOpen(false);
      toast.success('Team created');
    },
    onError: (e) => toast.error(extractErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTeamRequest }) =>
      usersApi.updateTeam(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      setEditing(null);
      toast.success('Team updated');
    },
    onError: (e) => toast.error(extractErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.deleteTeam(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      setDeleteTarget(null);
      toast.success('Team deleted');
    },
    onError: (e) => toast.error(extractErrorMessage(e)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-slate-900 sm:text-2xl">Teams</h1>
          <p className="mt-1 hidden text-sm text-slate-600 sm:block">
            Organize executives into teams for assignment, reporting, and territory ownership.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Add team
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
        </div>
      ) : teams.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-center">
          <UsersIcon className="mb-3 size-10 text-slate-300" />
          <h3 className="text-base font-medium text-slate-800">No teams yet</h3>
          <p className="mt-1 max-w-xs text-sm text-slate-500">
            Create your first team to start grouping sales executives.
          </p>
          <Button className="mt-4" onClick={() => setFormOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add team
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Name
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Manager
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Members
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {teams.map((team) => {
                const manager = team.managerUserId ? usersById.get(team.managerUserId) : null;
                const memberCount = users.filter((u) => u.teamId === team.id).length;
                return (
                  <TableRow key={team.id} className="border-b border-slate-100">
                    <TableCell className="py-3 font-medium text-slate-900">{team.name}</TableCell>
                    <TableCell className="py-3 text-slate-700">
                      {manager?.fullName ?? <span className="text-slate-400">Unassigned</span>}
                    </TableCell>
                    <TableCell className="py-3 text-slate-700 tabular-nums">{memberCount}</TableCell>
                    <TableCell className="py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="flex size-8 items-center justify-center rounded-md hover:bg-slate-100">
                          <MoreHorizontal className="size-4 text-slate-500" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditing(team)}>
                            <Pencil className="mr-2 size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(team)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 size-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <TeamFormDrawer
        open={formOpen || !!editing}
        onOpenChange={(open) => {
          if (!open) {
            setFormOpen(false);
            setEditing(null);
          }
        }}
        editData={editing}
        users={users}
        onSubmit={async (data) => {
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, data });
          } else {
            await createMutation.mutateAsync(data as CreateTeamRequest);
          }
        }}
        submitting={createMutation.isPending || updateMutation.isPending}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete team?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will be hidden from new assignments. Members keep their team_id intact and can be re-assigned.`
            : ''
        }
        confirmLabel="Delete"
        intent="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}

// ── Form drawer ───────────────────────────────────────────────────────

interface TeamFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editData?: TeamResponse | null;
  users: UserResponse[];
  onSubmit: (data: CreateTeamRequest | UpdateTeamRequest) => Promise<void>;
  submitting: boolean;
}

function TeamFormDrawer({
  open,
  onOpenChange,
  editData,
  users,
  onSubmit,
  submitting,
}: TeamFormDrawerProps) {
  const [name, setName] = useState('');
  const [managerUserId, setManagerUserId] = useState<string>('');
  const isEdit = Boolean(editData);

  // Reset form state when drawer opens or editData changes
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setName(editData?.name ?? '');
    setManagerUserId(editData?.managerUserId ?? '');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, editData]);

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error('Team name is required');
      return;
    }
    await onSubmit({
      name: name.trim(),
      managerUserId: managerUserId || undefined,
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit team' : 'Add team'}</SheetTitle>
          <SheetDescription>
            {isEdit
              ? 'Update the team details.'
              : 'Create a team and (optionally) assign a manager.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="team-name">Team name</Label>
            <Input
              id="team-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hyderabad South"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label>Manager (optional)</Label>
            <Select
              value={managerUserId || 'none'}
              onValueChange={(val) => setManagerUserId(!val || val === 'none' ? '' : val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.fullName} · {u.role.replace(/_/g, ' ').toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <SheetFooter className="px-4 pb-4">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {isEdit ? 'Save changes' : 'Create team'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
