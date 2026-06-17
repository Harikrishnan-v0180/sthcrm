'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Search,
  Plus,
  MoreHorizontal,
  Pencil,
  UserX,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { usersApi } from '@/lib/api/client';
import type {
  UserResponse,
  UserRole,
  UserStatus,
  UserSearchParams,
  CreateUserRequest,
  UpdateUserRequest,
  TeamResponse,
  ProblemDetail,
  Gender,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { UserFormDrawer } from '@/components/admin/user-form-drawer';
import { TempPasswordDialog } from '@/components/admin/temp-password-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { AxiosError } from 'axios';

const PAGE_SIZE = 50;

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  SALES_HEAD: 'Sales Head',
  SALES_MANAGER: 'Sales Manager',
  TEAM_LEAD: 'Team Lead',
  SALES_EXECUTIVE: 'Sales Executive',
  CP_MANAGER: 'CP Manager',
  TELE_CALLER: 'Tele Caller',
  AUDITOR: 'Auditor',
};

const STATUS_CONFIG: Record<UserStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-success-50 text-success-700' },
  inactive: { label: 'Inactive', className: 'bg-neutral-100 text-neutral-500' },
  suspended: { label: 'Suspended', className: 'bg-brand-red-100 text-brand-red-700' },
};

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function UsersPage() {
  const queryClient = useQueryClient();

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [page, setPage] = useState(0);

  // Drawer state
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserResponse | null>(null);

  // One-time temp-password reveal after admin creates a user
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{
    userName: string;
    phone: string;
    temporaryPassword: string;
  } | null>(null);

  // Build search params
  const searchParams: UserSearchParams = {
    page,
    size: PAGE_SIZE,
  };
  if (searchQuery.trim()) searchParams.query = searchQuery.trim();
  if (roleFilter) searchParams.role = roleFilter as UserRole;
  if (statusFilter) searchParams.status = statusFilter as UserStatus;
  if (teamFilter) searchParams.teamId = teamFilter;

  // Fetch users
  const { data: usersPage, isLoading } = useQuery({
    queryKey: ['users', searchParams],
    queryFn: () => usersApi.list(searchParams).then((res) => res.data),
  });

  // Fetch teams for filter and form
  const { data: teams = [] } = useQuery({
    queryKey: ['teams'],
    queryFn: () => usersApi.listTeams().then((res) => res.data),
  });

  // Create user mutation
  const createMutation = useMutation({
    mutationFn: (data: CreateUserRequest) => usersApi.create(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setFormOpen(false);
      toast.success('User created');
      const { user, temporaryPassword } = response.data;
      setTempPasswordInfo({
        userName: user.fullName,
        phone: user.phone ?? '',
        temporaryPassword,
      });
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  // Update user mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserRequest }) =>
      usersApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setFormOpen(false);
      setEditingUser(null);
      toast.success('User updated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  // Deactivate user mutation
  const deactivateMutation = useMutation({
    mutationFn: (id: string) => usersApi.update(id, { status: 'inactive' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeactivateTarget(null);
      toast.success('User deactivated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleAddUser() {
    setEditingUser(null);
    setFormOpen(true);
  }

  function handleEditUser(user: UserResponse) {
    setEditingUser(user);
    setFormOpen(true);
  }

  async function handleFormSubmit(data: Record<string, string | undefined>) {
    if (editingUser) {
      const updateData: UpdateUserRequest = {};
      if (data.fullName) updateData.fullName = data.fullName;
      if (data.email !== undefined) updateData.email = data.email;
      if (data.phone) updateData.phone = data.phone;
      if (data.role) updateData.role = data.role as UserRole;
      if (data.teamId) updateData.teamId = data.teamId;
      if (data.address !== undefined) updateData.address = data.address;
      if (data.dateOfBirth) updateData.dateOfBirth = data.dateOfBirth;
      if (data.gender) updateData.gender = data.gender as Gender;
      await updateMutation.mutateAsync({ id: editingUser.id, data: updateData });
    } else {
      const createData: CreateUserRequest = {
        fullName: data.fullName ?? '',
        phone: data.phone ?? '',
        role: data.role as UserRole,
      };
      if (data.email) createData.email = data.email;
      if (data.teamId) createData.teamId = data.teamId;
      await createMutation.mutateAsync(createData);
    }
  }

  function getTeamName(teamId: string | null): string {
    if (!teamId) return '—';
    const team = teams.find((t: TeamResponse) => t.id === teamId);
    return team?.name ?? '—';
  }

  const users = usersPage?.content ?? [];
  const totalPages = usersPage?.totalPages ?? 0;
  const totalElements = usersPage?.totalElements ?? 0;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">Users</h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">
            Manage user accounts, roles, and permissions
          </p>
        </div>
        <Button onClick={handleAddUser} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Add User
        </Button>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            type="search"
            placeholder="Search by name, phone, or email..."
            className="h-9 pl-9 text-sm"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>

        <Select
          value={roleFilter}
          onValueChange={(val) => {
            setRoleFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>

        {teams.length > 0 && (
          <Select
            value={teamFilter}
            onValueChange={(val) => {
              setTeamFilter(!val || val === 'all' ? '' : val);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Teams" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Teams</SelectItem>
              {teams.map((t: TeamResponse) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {(searchQuery || roleFilter || statusFilter || teamFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery('');
              setRoleFilter('');
              setStatusFilter('');
              setTeamFilter('');
              setPage(0);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Users table */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
        </div>
      ) : users.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <Users className="mb-3 size-12 text-neutral-400" />
          <h3 className="text-lg font-medium text-neutral-800">No users found</h3>
          <p className="mt-1 max-w-xs text-sm text-neutral-600">
            {searchQuery || roleFilter || statusFilter || teamFilter
              ? 'Try adjusting your filters to find what you are looking for.'
              : 'Get started by adding your first user.'}
          </p>
          {!searchQuery && !roleFilter && !statusFilter && !teamFilter && (
            <Button className="mt-4" onClick={handleAddUser}>
              <Plus className="mr-2 size-4" />
              Add User
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-neutral-200 bg-white">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50">
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Name
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Email
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Phone
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Role
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Team
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                    Last Login
                  </TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user: UserResponse) => {
                  const statusCfg = STATUS_CONFIG[user.status];
                  return (
                    <TableRow
                      key={user.id}
                      className="cursor-pointer border-b border-neutral-100 hover:bg-neutral-50"
                      onClick={() => handleEditUser(user)}
                    >
                      <TableCell className="py-3 font-medium text-neutral-900">
                        {user.fullName}
                      </TableCell>
                      <TableCell className="py-3 text-neutral-700">{user.email}</TableCell>
                      <TableCell className="py-3 text-neutral-700">{user.phone ?? '—'}</TableCell>
                      <TableCell className="py-3">
                        <span className="text-sm text-neutral-700">
                          {ROLE_LABELS[user.role] ?? user.role}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 text-neutral-700">
                        {getTeamName(user.teamId)}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={statusCfg.className}>
                          {statusCfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 text-neutral-500">
                        {formatDateTime(user.lastLoginAt)}
                      </TableCell>
                      <TableCell className="py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="flex size-8 items-center justify-center rounded-md hover:bg-neutral-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="size-4 text-neutral-500" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditUser(user);
                              }}
                            >
                              <Pencil className="mr-2 size-4" />
                              Edit
                            </DropdownMenuItem>
                            {user.status === 'active' && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeactivateTarget(user);
                                }}
                                className="text-destructive"
                              >
                                <UserX className="mr-2 size-4" />
                                Deactivate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-600">
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalElements)} of{' '}
              {totalElements} users
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="mr-1 size-4" />
                Previous
              </Button>
              <span className="text-sm text-neutral-600">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="ml-1 size-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Create/Edit drawer */}
      <UserFormDrawer
        open={formOpen}
        onOpenChange={setFormOpen}
        user={editingUser}
        teams={teams}
        onSubmit={handleFormSubmit}
      />

      {/* One-time temporary password reveal */}
      {tempPasswordInfo && (
        <TempPasswordDialog
          open={!!tempPasswordInfo}
          onOpenChange={(open) => {
            if (!open) setTempPasswordInfo(null);
          }}
          userName={tempPasswordInfo.userName}
          phone={tempPasswordInfo.phone}
          temporaryPassword={tempPasswordInfo.temporaryPassword}
        />
      )}

      {/* Deactivate confirmation */}
      <ConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate user?"
        description={
          deactivateTarget
            ? `${deactivateTarget.fullName} won't be able to sign in until reactivated. Their leads and tasks stay intact.`
            : ''
        }
        confirmLabel="Deactivate"
        intent="destructive"
        loading={deactivateMutation.isPending}
        onConfirm={() => {
          if (deactivateTarget) deactivateMutation.mutate(deactivateTarget.id);
        }}
      />
    </div>
  );
}
