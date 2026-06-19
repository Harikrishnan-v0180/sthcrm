'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Plus,
  Upload,
  Building2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Archive,
  ArchiveRestore,
  Table as TableIcon,
  LayoutGrid,
  ExternalLink,
} from 'lucide-react';
import { projectsApi, unitsApi } from '@/lib/api/client';
import { UnitHeatmap } from '@/components/projects/unit-heatmap';
import { InventoryMap } from '@/components/projects/inventory-map';
import type {
  CreateProjectRequest,
  ProjectResponse,
  ProjectStatus,
  TowerResponse,
  UnitResponse,
  UnitStatus,
  UnitSearchParams,
  UpdateProjectRequest,
  CreateTowerRequest,
  ProblemDetail,
  InventorySummaryResponse,
} from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { ProjectFormDrawer } from '@/components/admin/project-form-drawer';
import { SalesKnowledgeTab } from '@/components/admin/sales-knowledge-tab';
import { TowerFormDrawer } from '@/components/admin/tower-form-drawer';
import { UnitDetailDrawer } from '@/components/admin/unit-detail-drawer';
import { CsvUploadDialog } from '@/components/admin/csv-upload-dialog';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { AxiosError } from 'axios';

const PAGE_SIZE = 50;

const PROJECT_STATUS_CONFIG: Record<ProjectStatus, { label: string; className: string }> = {
  planning: { label: 'Planning', className: 'bg-slate-100 text-slate-600' },
  launched: { label: 'Launched', className: 'bg-info-50 text-info-600' },
  construction: { label: 'Construction', className: 'bg-brand-yellow-100 text-brand-yellow-700' },
  ready_to_move: { label: 'Ready to Move', className: 'bg-success-50 text-success-700' },
  completed: { label: 'Completed', className: 'bg-slate-100 text-slate-500' },
};

const UNIT_STATUS_CONFIG: Record<UnitStatus, { label: string; className: string }> = {
  available: { label: 'Available', className: 'bg-white text-slate-700 border-slate-300' },
  held: { label: 'Held', className: 'bg-brand-yellow-50 text-brand-yellow-700' },
  booked: { label: 'Booked', className: 'bg-success-50 text-success-700' },
  blocked: { label: 'Blocked', className: 'bg-slate-100 text-slate-600' },
  registered: { label: 'Registered', className: 'bg-success-50 text-success-700' },
  cancelled: { label: 'Cancelled', className: 'bg-rose-50 text-rose-700' },
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatPrice(paise: number | null): string {
  if (paise === null) return '—';
  const rupees = paise / 100;
  if (rupees >= 10000000) return `₹${(rupees / 10000000).toFixed(2)} Cr`;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(2)} L`;
  return `₹${rupees.toLocaleString('en-IN')}`;
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const projectId = params.id as string;

  const [editOpen, setEditOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  // Fetch project
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId).then((res) => res.data),
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateProjectRequest) => projectsApi.update(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setEditOpen(false);
      toast.success('Project updated');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  const archiveMutation = useMutation({
    mutationFn: () =>
      project?.archivedAt ? projectsApi.unarchive(projectId) : projectsApi.archive(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setArchiveConfirmOpen(false);
      toast.success(project?.archivedAt ? 'Project restored' : 'Project archived');
      if (!project?.archivedAt) router.push('/admin/projects');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  if (projectLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <Building2 className="mb-3 size-12 text-slate-400" />
        <h3 className="text-lg font-medium text-slate-800">Project not found</h3>
      </div>
    );
  }

  const statusCfg = PROJECT_STATUS_CONFIG[project.status];

  return (
    <div className="space-y-6">
      {/* Breadcrumbs + header */}
      <div>
        <Breadcrumbs
          items={[{ label: 'Projects', href: '/admin/projects' }, { label: project.name }]}
          className="mb-3"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold text-slate-900">{project.name}</h1>
            <Badge variant="outline" className="bg-slate-50 text-slate-600">
              {project.code}
            </Badge>
            <Badge variant="outline" className={statusCfg.className}>
              {statusCfg.label}
            </Badge>
            {project.archivedAt && (
              <Badge variant="outline" className="bg-slate-100 text-slate-500">
                Archived
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/portal/${projectId}`, '_blank')}
            >
              <ExternalLink className="mr-1.5 size-3.5" />
              Portal
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 size-3.5" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={project.archivedAt ? '' : 'text-rose-600 hover:bg-rose-50'}
              onClick={() => setArchiveConfirmOpen(true)}
            >
              {project.archivedAt ? (
                <>
                  <ArchiveRestore className="mr-1.5 size-3.5" />
                  Restore
                </>
              ) : (
                <>
                  <Archive className="mr-1.5 size-3.5" />
                  Archive
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="towers">Towers</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="knowledge">📚 Sales Knowledge</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab project={project} />
        </TabsContent>
        <TabsContent value="towers">
          <TowersTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="inventory">
          <InventoryTab projectId={projectId} project={project} />
        </TabsContent>
        <TabsContent value="knowledge">
          <SalesKnowledgeTab projectId={projectId} />
        </TabsContent>
      </Tabs>

      <ProjectFormDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        editData={project}
        onSubmit={async (data) => {
          // Detail page only opens the drawer in edit mode.
          await updateMutation.mutateAsync(data as UpdateProjectRequest);
        }}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={project.archivedAt ? 'Restore project?' : 'Archive project?'}
        description={
          project.archivedAt
            ? `${project.name} will reappear in the active list.`
            : `${project.name} will be hidden from the active list and from new lead/visit forms. Its inventory and booked units are preserved and you can restore it later.`
        }
        confirmLabel={project.archivedAt ? 'Restore' : 'Archive'}
        intent={project.archivedAt ? 'default' : 'destructive'}
        loading={archiveMutation.isPending}
        onConfirm={() => archiveMutation.mutate()}
      />
    </div>
  );
}

// ── Overview Tab ────────────────────────────────────────────────

function OverviewTab({ project }: { project: ProjectResponse }) {
  return (
    <div className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <OverviewField label="Address" value={project.address ?? '—'} />
      <OverviewField label="City" value={project.city ?? '—'} />
      <OverviewField label="State" value={project.state ?? '—'} />
      <OverviewField label="RERA Number" value={project.reraNumber ?? '—'} />
      <OverviewField label="Launch Date" value={formatDate(project.launchDate)} />
      <OverviewField label="Possession Date" value={formatDate(project.possessionDate)} />
      <OverviewField label="Price/sqft (Min)" value={formatPrice(project.pricePerSqftMin)} />
      <OverviewField label="Price/sqft (Max)" value={formatPrice(project.pricePerSqftMax)} />
      <OverviewField label="Created" value={formatDate(project.createdAt)} />
      <OverviewField label="Updated" value={formatDate(project.updatedAt)} />
    </div>
  );
}

function OverviewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-900">{value}</p>
    </div>
  );
}

// ── Towers Tab ─────────────────────────────────────────────────

function TowersTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [towerFormOpen, setTowerFormOpen] = useState(false);

  const { data: towers = [], isLoading } = useQuery({
    queryKey: ['towers', projectId],
    queryFn: () => projectsApi.towers(projectId).then((res) => res.data),
  });

  const createTowerMutation = useMutation({
    mutationFn: (data: CreateTowerRequest) => projectsApi.createTower(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['towers', projectId] });
      setTowerFormOpen(false);
      toast.success('Tower created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  async function handleTowerSubmit(data: CreateTowerRequest) {
    await createTowerMutation.mutateAsync(data);
  }

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-slate-900">Towers</h2>
        <Button size="sm" onClick={() => setTowerFormOpen(true)}>
          <Plus className="mr-1.5 size-4" />
          Add Tower
        </Button>
      </div>

      {towers.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
          <p className="text-sm text-slate-600">No towers yet.</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={() => setTowerFormOpen(true)}
          >
            <Plus className="mr-1.5 size-4" />
            Add Tower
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
                  Floors
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Units
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Status
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                  Created
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {towers.map((tower: TowerResponse) => {
                const sCfg = PROJECT_STATUS_CONFIG[tower.status];
                return (
                  <TableRow key={tower.id} className="border-b border-slate-100">
                    <TableCell className="py-3 font-medium text-slate-900">
                      {tower.name}
                    </TableCell>
                    <TableCell className="py-3 text-slate-700">
                      {tower.totalFloors ?? '—'}
                    </TableCell>
                    <TableCell className="py-3 text-slate-700">
                      {tower.totalUnits ?? '—'}
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className={sCfg?.className}>
                        {sCfg?.label ?? tower.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 text-slate-500">
                      {formatDate(tower.createdAt)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <TowerFormDrawer
        open={towerFormOpen}
        onOpenChange={setTowerFormOpen}
        onSubmit={handleTowerSubmit}
      />
    </div>
  );
}

// ── Inventory Tab ──────────────────────────────────────────────

function InventoryTab({
  projectId,
  project,
}: {
  projectId: string;
  project: ProjectResponse | undefined;
}) {
  const queryClient = useQueryClient();
  const [towerFilter, setTowerFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [floorFilter, setFloorFilter] = useState<string>('');
  const [page, setPage] = useState(0);
  const [csvDialogOpen, setCsvDialogOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<UnitResponse | null>(null);
  const [unitDrawerOpen, setUnitDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'map' | 'heatmap'>('map');
  const [bulkSelected, setBulkSelected] = useState<Set<string>>(new Set());

  const toggleBulk = (unitId: string) => {
    setBulkSelected((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });
  };
  const clearBulk = () => setBulkSelected(new Set());

  const bulkChangeStatus = async (status: UnitStatus, reason: string) => {
    const ids = Array.from(bulkSelected);
    if (!ids.length) return;
    const results = await Promise.allSettled(
      ids.map((id) => unitsApi.changeStatus(id, { status, reason })),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed === 0) {
      toast.success(`Updated ${ids.length} unit${ids.length === 1 ? '' : 's'} to ${status}`);
    } else {
      toast.error(`${failed} of ${ids.length} updates failed (invalid transitions?)`);
    }
    clearBulk();
    queryClient.invalidateQueries({ queryKey: ['units', projectId] });
    queryClient.invalidateQueries({ queryKey: ['inventory-summary', projectId] });
  };

  // Fetch towers for the filter dropdown
  const { data: towers = [] } = useQuery({
    queryKey: ['towers', projectId],
    queryFn: () => projectsApi.towers(projectId).then((res) => res.data),
  });

  // Fetch inventory summary
  const { data: summary } = useQuery({
    queryKey: ['inventory-summary', projectId],
    queryFn: () => projectsApi.inventorySummary(projectId).then((res) => res.data),
  });

  // Build params
  const unitParams: UnitSearchParams = { page, size: PAGE_SIZE };
  if (towerFilter) unitParams.towerId = towerFilter;
  if (statusFilter) unitParams.status = statusFilter as UnitStatus;
  if (floorFilter) unitParams.floor = Number(floorFilter);

  // Fetch units
  const { data: unitsPage, isLoading } = useQuery({
    queryKey: ['units', projectId, unitParams],
    queryFn: () => projectsApi.units(projectId, unitParams).then((res) => res.data),
  });

  const units = unitsPage?.content ?? [];
  const totalPages = unitsPage?.totalPages ?? 0;
  const totalElements = unitsPage?.totalElements ?? 0;

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      {summary && <SummaryCards summary={summary} />}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {towers.length > 0 && (
          <Select
            value={towerFilter}
            onValueChange={(val) => {
              setTowerFilter(!val || val === 'all' ? '' : val);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Towers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Towers</SelectItem>
              {towers.map((t: TowerResponse) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(!val || val === 'all' ? '' : val);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(UNIT_STATUS_CONFIG).map(([value, config]) => (
              <SelectItem key={value} value={value}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="number"
          placeholder="Floor"
          className="h-8 w-24"
          value={floorFilter}
          onChange={(e) => {
            setFloorFilter(e.target.value);
            setPage(0);
          }}
        />

        <div className="ml-auto flex items-center gap-2">
          {/* View mode toggle — heatmap groups units by tower+floor for an
              at-a-glance availability view; table is the existing detail. */}
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                viewMode === 'map'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-pressed={viewMode === 'map'}
            >
              <LayoutGrid className="size-3.5" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('heatmap')}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                viewMode === 'heatmap'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-pressed={viewMode === 'heatmap'}
            >
              <Building2 className="size-3.5" />
              Heatmap
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                viewMode === 'table'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-pressed={viewMode === 'table'}
            >
              <TableIcon className="size-3.5" />
              Table
            </button>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setCsvDialogOpen(true)}>
            <Upload className="mr-1.5 size-4" />
            Upload CSV
          </Button>
        </div>
      </div>

      {viewMode === 'map' && project && (
        <>
          {bulkSelected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-900 bg-slate-900 px-3 py-2 text-xs text-white">
              <span className="font-medium">{bulkSelected.size} selected</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => bulkChangeStatus('blocked', 'Bulk blocked via inventory map')}
              >
                Mark Blocked
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => bulkChangeStatus('available', 'Bulk released via inventory map')}
              >
                Release / Available
              </Button>
              <Button size="sm" variant="ghost" className="text-white" onClick={clearBulk}>
                Clear
              </Button>
            </div>
          )}
          <InventoryMap
            project={project}
            onSelect={(u) => {
              setSelectedUnit(u);
              setUnitDrawerOpen(true);
            }}
            selection={{
              selectedIds: bulkSelected,
              onToggle: toggleBulk,
              onClear: clearBulk,
            }}
          />
        </>
      )}

      {viewMode === 'heatmap' && (
        <UnitHeatmap
          projectId={projectId}
          towers={towers}
          onSelect={(u) => {
            setSelectedUnit(u);
            setUnitDrawerOpen(true);
          }}
        />
      )}

      {/* Units table */}
      {viewMode === 'table' &&
        (isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-neutral-900" />
          </div>
        ) : units.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
            <p className="text-sm text-slate-600">No units found.</p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-2"
              onClick={() => setCsvDialogOpen(true)}
            >
              <Upload className="mr-1.5 size-4" />
              Upload CSV
            </Button>
          </div>
        ) : (
          <>
            <div className="rounded-lg border border-slate-200 bg-white">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Unit #
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Floor
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Type
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Area (sqft)
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Price
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Facing
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {units.map((unit: UnitResponse) => {
                    const usCfg = UNIT_STATUS_CONFIG[unit.status];
                    return (
                      <TableRow
                        key={unit.id}
                        className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                        onClick={() => {
                          setSelectedUnit(unit);
                          setUnitDrawerOpen(true);
                        }}
                      >
                        <TableCell className="py-3 font-medium text-slate-900">
                          {unit.unitNumber}
                        </TableCell>
                        <TableCell className="py-3 text-slate-700">{unit.floor ?? '—'}</TableCell>
                        <TableCell className="py-3 text-slate-700">{unit.type}</TableCell>
                        <TableCell className="py-3 text-slate-700">
                          {unit.superBuiltUpSqft ?? unit.carpetAreaSqft ?? '—'}
                        </TableCell>
                        <TableCell className="py-3 text-slate-700">
                          {formatPrice(unit.currentPrice ?? unit.basePrice)}
                        </TableCell>
                        <TableCell className="py-3 text-slate-700">
                          {unit.facing ?? '—'}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge variant="outline" className={usCfg.className}>
                            {usCfg.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalElements)} of{' '}
                {totalElements} units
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
                <span className="text-sm text-slate-600">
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
        ))}

      <CsvUploadDialog open={csvDialogOpen} onOpenChange={setCsvDialogOpen} projectId={projectId} />

      <UnitDetailDrawer
        open={unitDrawerOpen}
        onOpenChange={setUnitDrawerOpen}
        unit={selectedUnit}
        projectId={projectId}
      />
    </div>
  );
}

// ── Summary Cards ──────────────────────────────────────────────

function SummaryCards({ summary }: { summary: InventorySummaryResponse }) {
  const cards = [
    { label: 'Total', value: summary.totalUnits, className: 'border-slate-200' },
    {
      label: 'Available',
      value: summary.countByStatus['available'] ?? 0,
      className: 'border-slate-200',
    },
    {
      label: 'Held',
      value: summary.countByStatus['held'] ?? 0,
      className: 'border-brand-yellow-200',
    },
    {
      label: 'Booked',
      value: summary.countByStatus['booked'] ?? 0,
      className: 'border-success-200',
    },
    {
      label: 'Blocked',
      value: summary.countByStatus['blocked'] ?? 0,
      className: 'border-slate-200',
    },
  ];

  return (
    <div className="grid grid-cols-5 gap-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`rounded-lg border bg-white p-3 text-center ${card.className}`}
        >
          <p className="text-2xl font-semibold text-slate-900">{card.value}</p>
          <p className="text-xs text-slate-500">{card.label}</p>
        </div>
      ))}
    </div>
  );
}
