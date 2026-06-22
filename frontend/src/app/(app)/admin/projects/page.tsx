'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Building2, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { projectsApi, unitsApi } from '@/lib/api/client';
import type {
  BulkCreateUnitsRequest,
  ProjectResponse,
  ProjectStatus,
  ProjectSearchParams,
  CreateProjectRequest,
  ProblemDetail,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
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
import { ProjectFormDrawer } from '@/components/admin/project-form-drawer';
import { ArchivedSection } from '@/components/shared/archived-section';
import { AxiosError } from 'axios';

const PAGE_SIZE = 50;

const STATUS_CONFIG: Record<ProjectStatus, { label: string; className: string }> = {
  planning: { label: 'Planning', className: 'bg-slate-100 text-slate-600' },
  launched: { label: 'Launched', className: 'bg-info-50 text-info-600' },
  construction: { label: 'Construction', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  ready_to_move: { label: 'Ready to Move', className: 'bg-success-50 text-success-700' },
  completed: { label: 'Completed', className: 'bg-slate-100 text-slate-500' },
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function ProjectsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [archivedOpen, setArchivedOpen] = useState(false);

  const searchParams: ProjectSearchParams = {
    page,
    size: PAGE_SIZE,
    archived: false,
  };
  if (statusFilter) searchParams.status = statusFilter as ProjectStatus;

  const { data: projectsPage, isLoading } = useQuery({
    queryKey: ['projects', searchParams],
    queryFn: () => projectsApi.list(searchParams).then((res) => res.data),
  });

  // Archived projects — only fetched when the section is expanded.
  const { data: archivedProjectsPage } = useQuery({
    queryKey: ['projects-archived'],
    queryFn: () =>
      projectsApi.list({ archived: true, page: 0, size: 100 }).then((res) => res.data),
    enabled: archivedOpen,
  });
  const archivedProjects = archivedProjectsPage?.content ?? [];

  const createMutation = useMutation({
    mutationFn: async (vars: {
      data: CreateProjectRequest;
      inventory?: BulkCreateUnitsRequest;
    }) => {
      const created = await projectsApi.create(vars.data);
      const projectId = created.data.id;
      let seeded: number | null = null;
      if (vars.inventory) {
        const res = await unitsApi.bulkCreate(projectId, vars.inventory);
        seeded = res.data.created;
      }
      return { project: created.data, seeded };
    },
    onSuccess: ({ seeded }) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setFormOpen(false);
      if (seeded != null) {
        toast.success(`Project created — ${seeded} unit${seeded === 1 ? '' : 's'} seeded`);
      } else {
        toast.success('Project created');
      }
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => projectsApi.unarchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['projects-archived'] });
      toast.success('Project restored');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  async function handleFormSubmit(
    data: CreateProjectRequest | unknown,
    opts?: { inventory?: BulkCreateUnitsRequest },
  ) {
    // List page only mounts the drawer in create mode.
    await createMutation.mutateAsync({
      data: data as CreateProjectRequest,
      inventory: opts?.inventory,
    });
  }

  const allProjects = projectsPage?.content ?? [];
  // Client-side search across loaded page (name, code, city).
  const projects = searchQuery.trim()
    ? allProjects.filter((p: ProjectResponse) => {
        const q = searchQuery.toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.code?.toLowerCase().includes(q) ||
          p.city?.toLowerCase().includes(q)
        );
      })
    : allProjects;
  const totalPages = projectsPage?.totalPages ?? 0;
  const totalElements = projectsPage?.totalElements ?? 0;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-foreground sm:text-2xl">Projects</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">Manage real estate projects and inventory</p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Add Project
        </Button>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by name, code, or city"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([value, config]) => (
              <SelectItem key={value} value={value}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(statusFilter || searchQuery) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter('');
              setSearchQuery('');
              setPage(0);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Projects table */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-foreground" />
        </div>
      ) : projects.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <Building2 className="mb-3 size-12 text-muted-foreground" />
          <h3 className="text-lg font-medium text-foreground">No projects found</h3>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            {statusFilter
              ? 'Try adjusting your filters to find what you are looking for.'
              : 'Get started by adding your first project.'}
          </p>
          {!statusFilter && (
            <Button className="mt-4" onClick={() => setFormOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Project
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted">
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Name
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Code
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    RERA
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    City
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Created
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project: ProjectResponse) => {
                  const statusCfg = STATUS_CONFIG[project.status];
                  return (
                    <TableRow
                      key={project.id}
                      className="cursor-pointer border-b border-border hover:bg-muted/50"
                      onClick={() => router.push(`/admin/projects/${project.id}`)}
                    >
                      <TableCell className="py-3 font-medium text-foreground">
                        {project.name}
                      </TableCell>
                      <TableCell className="py-3 text-foreground/80">{project.code}</TableCell>
                      <TableCell className="py-3 text-foreground/80">
                        {project.reraNumber ?? '—'}
                      </TableCell>
                      <TableCell className="py-3 text-foreground/80">{project.city ?? '—'}</TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={statusCfg?.className}>
                          {statusCfg?.label ?? project.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 text-muted-foreground">
                        {formatDate(project.createdAt)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalElements)} of{' '}
              {totalElements} projects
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
              <span className="text-sm text-muted-foreground">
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

      {/* Archived projects — controlled so the fetch only fires on expand */}
      <ArchivedSection
        open={archivedOpen}
        onOpenChange={setArchivedOpen}
        items={archivedProjects}
        renderItem={(p) => (
          <>
            <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.code}</p>
            {p.city && <p className="mt-1 text-xs text-muted-foreground">{p.city}</p>}
          </>
        )}
        onItemClick={(p) => router.push(`/admin/projects/${p.id}`)}
        onRestore={(p) => unarchiveMutation.mutate(p.id)}
      />

      {/* Create project drawer */}
      <ProjectFormDrawer open={formOpen} onOpenChange={setFormOpen} onSubmit={handleFormSubmit} />
    </div>
  );
}
