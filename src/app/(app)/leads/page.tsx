'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Plus,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Kanban as KanbanIcon,
  Search,
  Table2,
  Archive,
  ArchiveRestore,
  MoreHorizontal,
} from 'lucide-react';
import { leadsApi, projectsApi, usersApi } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';
import type {
  LeadResponse,
  LeadStage,
  LeadTemperature,
  LeadSearchParams,
  CreateLeadRequest,
  ProjectResponse,
  UserResponse,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { LeadFormDrawer } from '@/components/leads/lead-form-drawer';
import { ReassignLeadDialog } from '@/components/leads/reassign-lead-dialog';
import { UserPlus } from 'lucide-react';
import { ProjectFormDrawer } from '@/components/admin/project-form-drawer';
import { KanbanBoard } from '@/components/leads/kanban-board';
import type { CreateProjectRequest } from '@/lib/api/types';
import {
  STAGE_CONFIG,
  TEMPERATURE_CONFIG,
  LEAD_SOURCES,
  formatDateTime,
  extractErrorMessage,
} from '@/components/leads/lead-config';

const PAGE_SIZE = 50;

export default function LeadsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  // Filters
  const [stageFilter, setStageFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [temperatureFilter, setTemperatureFilter] = useState<string>('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('');
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [sortOption, setSortOption] = useState<string>('created_at,desc');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [reassignLead, setReassignLead] = useState<LeadResponse | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce the search input by 300ms so we don't refire on every keystroke.
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  // Reset to page 0 when the search term changes — old page numbers are stale.
  useEffect(() => {
    setPage(0);
  }, [debouncedSearch]);

  // Build search params for active leads
  const searchParams: LeadSearchParams = { page, size: PAGE_SIZE, archived: false };
  if (stageFilter) searchParams.stage = stageFilter as LeadStage;
  if (sourceFilter) searchParams.source = sourceFilter;
  if (temperatureFilter) searchParams.temperature = temperatureFilter as LeadTemperature;
  if (assigneeFilter) searchParams.assignedTo = assigneeFilter;
  if (projectFilter) searchParams.projectId = projectFilter;
  if (dateFrom) searchParams.createdFrom = new Date(dateFrom).toISOString();
  if (dateTo) {
    const endOfDay = new Date(dateTo);
    endOfDay.setHours(23, 59, 59, 999);
    searchParams.createdTo = endOfDay.toISOString();
  }
  if (debouncedSearch.trim()) searchParams.q = debouncedSearch.trim();
  searchParams.sort = sortOption;

  // Fetch active leads
  const { data: leadsPage, isLoading } = useQuery({
    queryKey: ['leads', searchParams],
    queryFn: () => leadsApi.list(searchParams).then((res) => res.data),
  });

  // Fetch archived leads only when the user expands the archived section.
  // Otherwise we burn a request loading 100 archived rows on every page mount.
  const { data: archivedPage } = useQuery({
    queryKey: ['leads-archived'],
    queryFn: () =>
      leadsApi.list({ archived: true, page: 0, size: 100 }).then((res) => res.data),
    enabled: showArchived,
  });

  // Fetch projects for filter + form
  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  // Fetch users for assignee filter
  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200, status: 'active' }],
    queryFn: () => usersApi.list({ page: 0, size: 200, status: 'active' }).then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateLeadRequest) => leadsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setFormOpen(false);
      toast.success('Lead created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: (data: CreateProjectRequest) => projectsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setProjectFormOpen(false);
      setFormOpen(true);
      toast.success('Project created — pick it from the dropdown');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (lead: LeadResponse) =>
      lead.archivedAt ? leadsApi.unarchive(lead.id) : leadsApi.archive(lead.id),
    onSuccess: (_resp, lead) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leads-archived'] });
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      toast.success(
        lead.archivedAt ? `"${lead.fullName}" restored` : `"${lead.fullName}" archived`,
      );
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  async function handleFormSubmit(data: CreateLeadRequest | unknown) {
    // The leads list page only mounts the form in create mode, so the payload is always a Create.
    await createMutation.mutateAsync(data as CreateLeadRequest);
  }

  function getUserName(userId: string | null): string {
    if (!userId) return '—';
    const user = (usersPage?.content ?? []).find((u: UserResponse) => u.id === userId);
    return user?.fullName ?? '—';
  }

  const allLeads = leadsPage?.content ?? [];
  const archivedLeads = archivedPage?.content ?? [];
  // Server now does the search via the `q` param (case-insensitive ILIKE
  // on full_name / phone / display_id / email). Pages other than this one
  // remain searchable too — pagination respects the filter.
  const leads = allLeads;
  const totalPages = leadsPage?.totalPages ?? 0;
  const totalElements = leadsPage?.totalElements ?? 0;

  const hasAnyFilter =
    stageFilter ||
    sourceFilter ||
    temperatureFilter ||
    assigneeFilter ||
    projectFilter ||
    dateFrom ||
    dateTo;

  function clearFilters() {
    setStageFilter('');
    setSourceFilter('');
    setTemperatureFilter('');
    setAssigneeFilter('');
    setProjectFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(0);
  }

  return (
    <div className="space-y-6">
      {/* Page header — stacks on mobile */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-neutral-900">Leads</h1>
          <p className="mt-1 text-sm text-neutral-600">Manage and track your leads</p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="w-full sm:w-auto">
          <Plus className="mr-2 size-4" />
          Add Lead
        </Button>
      </div>

      {/* View toggle */}
      <Tabs defaultValue="table">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="table" className="flex-1 sm:flex-initial">
              <Table2 className="mr-1.5 size-4" />
              Table
            </TabsTrigger>
            <TabsTrigger value="kanban" className="flex-1 sm:flex-initial">
              <KanbanIcon className="mr-1.5 size-4" />
              Kanban
            </TabsTrigger>
          </TabsList>

          {hasAnyFilter && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {/* Table View */}
        <TabsContent value="table">
          {/* Search input — filters the currently-loaded page */}
          <div className="relative mb-3 max-w-md">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
            <Input
              type="search"
              placeholder="Search by name, phone, email, or lead ID"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Filter bar — wraps to multiple rows on mobile, full-width selects */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <Select
              value={stageFilter}
              onValueChange={(val) => {
                setStageFilter(!val || val === 'all' ? '' : val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All Stages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stages</SelectItem>
                {Object.entries(STAGE_CONFIG).map(([value, config]) => (
                  <SelectItem key={value} value={value}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={sourceFilter}
              onValueChange={(val) => {
                setSourceFilter(!val || val === 'all' ? '' : val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="All Sources" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {LEAD_SOURCES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={temperatureFilter}
              onValueChange={(val) => {
                setTemperatureFilter(!val || val === 'all' ? '' : val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Temperature" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Temps</SelectItem>
                {Object.entries(TEMPERATURE_CONFIG).map(([value, config]) => (
                  <SelectItem key={value} value={value}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={assigneeFilter}
              onValueChange={(val) => {
                setAssigneeFilter(!val || val === 'all' ? '' : val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All Assignees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                {(usersPage?.content ?? []).map((u: UserResponse) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={projectFilter}
              onValueChange={(val) => {
                setProjectFilter(!val || val === 'all' ? '' : val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All Projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {(projectsPage?.content ?? []).map((p: ProjectResponse) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
              <Input
                type="date"
                className="h-9 w-full text-sm sm:w-36"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
              />
              <span className="text-sm text-neutral-400">to</span>
              <Input
                type="date"
                className="h-9 w-full text-sm sm:w-36"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <Select
              value={sortOption}
              onValueChange={(val) => {
                if (val) setSortOption(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="created_at,desc">Newest first</SelectItem>
                <SelectItem value="created_at,asc">Oldest first</SelectItem>
                <SelectItem value="full_name,asc">Name (A → Z)</SelectItem>
                <SelectItem value="full_name,desc">Name (Z → A)</SelectItem>
                <SelectItem value="next_followup_at,asc">Follow-up (soonest)</SelectItem>
                <SelectItem value="last_activity_at,desc">Last activity</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
            </div>
          ) : leads.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <Users className="mb-3 size-12 text-neutral-400" />
              <h3 className="text-lg font-medium text-neutral-800">No leads found</h3>
              <p className="mt-1 max-w-xs text-sm text-neutral-600">
                {hasAnyFilter
                  ? 'Try adjusting your filters to find what you are looking for.'
                  : 'Your first lead is one click away.'}
              </p>
              {!hasAnyFilter && (
                <Button className="mt-4" onClick={() => setFormOpen(true)}>
                  <Plus className="mr-2 size-4" />
                  Add Lead
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="-mx-4 overflow-x-auto rounded-lg border border-neutral-200 bg-white sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-neutral-50">
                      <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                        ID
                      </TableHead>
                      <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                        Name
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase sm:table-cell">
                        Phone
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase md:table-cell">
                        Source
                      </TableHead>
                      <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                        Stage
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase md:table-cell">
                        Temp
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase lg:table-cell">
                        Assigned To
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase lg:table-cell">
                        Last Activity
                      </TableHead>
                      <TableHead className="hidden text-xs font-medium tracking-wide text-neutral-600 uppercase lg:table-cell">
                        Next Followup
                      </TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead: LeadResponse) => {
                      const stageCfg = STAGE_CONFIG[lead.currentStage];
                      const tempCfg = lead.temperature
                        ? TEMPERATURE_CONFIG[lead.temperature]
                        : null;
                      return (
                        <TableRow
                          key={lead.id}
                          className="cursor-pointer border-b border-neutral-100 hover:bg-neutral-50"
                          onClick={() => router.push(`/leads/${lead.id}`)}
                        >
                          <TableCell className="py-3 font-mono text-xs text-neutral-500">
                            {lead.displayId}
                          </TableCell>
                          <TableCell className="py-3 font-medium text-neutral-900">
                            {lead.fullName}
                          </TableCell>
                          <TableCell className="hidden py-3 text-neutral-700 sm:table-cell">
                            {lead.phone}
                          </TableCell>
                          <TableCell className="hidden py-3 text-neutral-700 md:table-cell">
                            {lead.source ?? '—'}
                          </TableCell>
                          <TableCell className="py-3">
                            <Badge variant="outline" className={stageCfg?.className}>
                              {stageCfg?.label ?? lead.currentStage}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden py-3 md:table-cell">
                            {tempCfg ? (
                              <Badge variant="outline" className={tempCfg.className}>
                                {tempCfg.label}
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </TableCell>
                          <TableCell className="hidden py-3 text-neutral-700 lg:table-cell">
                            {getUserName(lead.assignedToUserId)}
                          </TableCell>
                          <TableCell className="hidden py-3 text-neutral-500 lg:table-cell">
                            {formatDateTime(lead.lastContactedAt)}
                          </TableCell>
                          <TableCell className="hidden py-3 text-neutral-500 lg:table-cell">
                            {formatDateTime(lead.nextFollowupAt)}
                          </TableCell>
                          <TableCell className="py-3">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                className="flex size-8 items-center justify-center rounded-md hover:bg-neutral-100"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <MoreHorizontal className="size-4 text-neutral-500" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReassignLead(lead);
                                  }}
                                >
                                  <UserPlus className="mr-2 size-4" />
                                  {lead.assignedToUserId ? 'Reassign' : 'Assign'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    archiveMutation.mutate(lead);
                                  }}
                                >
                                  <Archive className="mr-2 size-4" />
                                  Archive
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

              {/* Pagination */}
              <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
                <p className="text-sm text-neutral-600">
                  Showing {page * PAGE_SIZE + 1}
                  {'–'}
                  {Math.min((page + 1) * PAGE_SIZE, totalElements)} of {totalElements} leads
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
        </TabsContent>

        {/* Kanban View */}
        <TabsContent value="kanban">
          <KanbanBoard projectId={projectFilter || undefined} />
        </TabsContent>
      </Tabs>

      {/* Archived leads — collapsible bottom section. Toggle shows always so
          the user has an obvious way to open it; the fetch only fires when
          the section is expanded (see queryFn `enabled: showArchived` above). */}
      <div className="mt-6 border-t border-neutral-200 pt-4">
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className="flex items-center gap-2 text-sm text-neutral-600 transition-colors hover:text-neutral-900"
        >
          <Archive className="size-4" />
          <span>
            Archived{archivedLeads.length > 0 && ` (${archivedLeads.length})`}
          </span>
          {showArchived ? (
            <ChevronUp className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>
          {showArchived && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {archivedLeads.map((lead: LeadResponse) => (
                <div
                  key={lead.id}
                  className="group flex items-start justify-between gap-2 rounded-lg border border-neutral-200 bg-white p-3 opacity-80 transition-opacity hover:opacity-100"
                >
                  <button
                    type="button"
                    onClick={() => router.push(`/leads/${lead.id}`)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-neutral-900">
                      {lead.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">
                      {lead.displayId} · {lead.phone}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge
                        variant="outline"
                        className={STAGE_CONFIG[lead.currentStage]?.className}
                      >
                        {STAGE_CONFIG[lead.currentStage]?.label ?? lead.currentStage}
                      </Badge>
                      {lead.source && (
                        <Badge variant="outline" className="bg-neutral-50 text-xs text-neutral-600">
                          {lead.source}
                        </Badge>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => archiveMutation.mutate(lead)}
                    className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                    title="Restore lead"
                    aria-label="Restore lead"
                  >
                    <ArchiveRestore className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
      </div>

      {/* Create lead drawer */}
      <LeadFormDrawer
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleFormSubmit}
        projects={projectsPage?.content ?? []}
        users={usersPage?.content ?? []}
        defaultAssigneeId={currentUser?.id}
        onAddNewProject={() => {
          setFormOpen(false);
          setProjectFormOpen(true);
        }}
      />

      {/* Inline create-project drawer (opened from the lead form) */}
      <ProjectFormDrawer
        open={projectFormOpen}
        onOpenChange={(open) => {
          setProjectFormOpen(open);
          if (!open) setFormOpen(true);
        }}
        onSubmit={async (data) => {
          // Inline project flow from the lead form is always create.
          await createProjectMutation.mutateAsync(data as CreateProjectRequest);
        }}
      />

      {/* Assign / reassign dialog launched from each row's kebab menu */}
      <ReassignLeadDialog
        open={Boolean(reassignLead)}
        onOpenChange={(open) => {
          if (!open) setReassignLead(null);
        }}
        lead={reassignLead}
        users={usersPage?.content ?? []}
        getUserName={getUserName}
      />
    </div>
  );
}
