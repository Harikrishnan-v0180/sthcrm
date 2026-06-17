'use client';

import { useMemo, useState } from 'react';
import { Grid3x3, Filter as FilterIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { projectsApi } from '@/lib/api/client';
import type {
  ProjectResponse,
  UnitFacing,
  UnitResponse,
  UnitStatus,
  UnitType,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface InventoryMapProps {
  project: ProjectResponse;
  onSelect?: (unit: UnitResponse) => void;
  /** When provided, the map exposes multi-select for bulk actions. */
  selection?: {
    selectedIds: Set<string>;
    onToggle: (unitId: string) => void;
    onClear: () => void;
  };
}

/**
 * BookMyShow-style flat grid that uses the project's layoutCols to render N
 * tiles per row. Pastel fills for status + a legend strip with live counts.
 *
 * Why a separate component from UnitHeatmap: the heatmap groups by tower /
 * floor, which only makes sense for vertical buildings. Plots and single-
 * tower layouts read better as a flat seat-map grid.
 */
const STATUS_STYLE: Record<UnitStatus, { fill: string; ring: string; label: string }> = {
  available: {
    fill: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    ring: 'ring-emerald-500',
    label: 'Available',
  },
  held: {
    fill: 'bg-amber-100 text-amber-800 border-amber-200',
    ring: 'ring-amber-500',
    label: 'Held',
  },
  booked: {
    fill: 'bg-rose-100 text-rose-800 border-rose-200',
    ring: 'ring-rose-500',
    label: 'Booked',
  },
  registered: {
    fill: 'bg-rose-200 text-rose-900 border-rose-300',
    ring: 'ring-rose-600',
    label: 'Registered',
  },
  blocked: {
    fill: 'bg-neutral-200 text-neutral-700 border-neutral-300',
    ring: 'ring-neutral-500',
    label: 'Blocked',
  },
  cancelled: {
    fill: 'bg-neutral-100 text-neutral-400 border-neutral-200 line-through',
    ring: 'ring-neutral-400',
    label: 'Cancelled',
  },
};

const UNIT_TYPES: UnitType[] = [
  '1BHK',
  '2BHK',
  '3BHK',
  '4BHK',
  '5BHK',
  'STUDIO',
  'DUPLEX',
  'PENTHOUSE',
  'VILLA',
  'PLOT',
  'SHOP',
  'OFFICE',
];

const UNIT_FACINGS: UnitFacing[] = [
  'NORTH',
  'SOUTH',
  'EAST',
  'WEST',
  'NORTH_EAST',
  'NORTH_WEST',
  'SOUTH_EAST',
  'SOUTH_WEST',
];

export function InventoryMap({ project, onSelect, selection }: InventoryMapProps) {
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [facingFilter, setFacingFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // One shot: pull every unit on the project so the grid can render without
  // pagination. 1000 covers our planned 60-200 plot layouts + headroom.
  const { data: page, isLoading } = useQuery({
    queryKey: ['units', project.id, 'inventory-map'],
    queryFn: () =>
      projectsApi
        .units(project.id, { page: 0, size: 1000 })
        .then((r) => r.data),
  });

  const allUnits = useMemo(() => page?.content ?? [], [page?.content]);

  const filtered = useMemo(() => {
    return allUnits.filter((u) => {
      if (typeFilter && u.type !== typeFilter) return false;
      if (facingFilter && u.facing !== facingFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      return true;
    });
  }, [allUnits, typeFilter, facingFilter, statusFilter]);

  const ordered = useMemo(() => {
    // Stable, human-friendly order so a re-render doesn't shuffle the tiles.
    return [...filtered].sort((a, b) =>
      a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }),
    );
  }, [filtered]);

  const counts = useMemo(() => {
    const out: Record<UnitStatus, number> = {
      available: 0,
      held: 0,
      booked: 0,
      registered: 0,
      blocked: 0,
      cancelled: 0,
    };
    for (const u of allUnits) out[u.status]++;
    return out;
  }, [allUnits]);

  const layoutCols = Math.max(1, Math.min(50, project.layoutCols || 10));

  if (isLoading) {
    return (
      <div className="rounded-lg border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
        Loading inventory…
      </div>
    );
  }

  if (!allUnits.length) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center">
        <Grid3x3 className="mx-auto mb-2 size-6 text-neutral-400" />
        <p className="text-sm font-medium text-neutral-900">No units yet</p>
        <p className="mt-1 text-xs text-neutral-500">
          Seed units on project creation, or upload a CSV.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Legend + live status counts */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs">
        <span className="font-medium text-neutral-700">Legend:</span>
        {(Object.keys(STATUS_STYLE) as UnitStatus[]).map((k) => {
          const cfg = STATUS_STYLE[k];
          return (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={cn('inline-block size-3 rounded border', cfg.fill)} />
              <span className="text-neutral-600">
                {cfg.label}
                <span className="ml-1 font-mono text-neutral-400">{counts[k]}</span>
              </span>
            </span>
          );
        })}
      </div>

      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterIcon className="size-3.5 text-neutral-400" />
        <Select
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(!v || v === 'all' ? '' : v)}
        >
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {UNIT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={facingFilter}
          onValueChange={(v) => setFacingFilter(!v || v === 'all' ? '' : v)}
        >
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue placeholder="All Facings" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Facings</SelectItem>
            {UNIT_FACINGS.map((f) => (
              <SelectItem key={f} value={f}>
                {f.replace('_', '-')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(!v || v === 'all' ? '' : v)}
        >
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {(Object.keys(STATUS_STYLE) as UnitStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_STYLE[s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <p className="ml-2 text-xs text-neutral-500">
          Showing {ordered.length} of {allUnits.length}
        </p>

        {selection && selection.selectedIds.size > 0 && (
          <p className="ml-auto text-xs font-medium text-neutral-900">
            {selection.selectedIds.size} selected
            <button
              type="button"
              onClick={selection.onClear}
              className="ml-2 text-neutral-500 underline-offset-2 hover:underline"
            >
              Clear
            </button>
          </p>
        )}
      </div>

      {/* Grid */}
      <div
        className="grid gap-1.5 rounded-lg border border-neutral-200 bg-white p-3"
        style={{
          gridTemplateColumns: `repeat(${layoutCols}, minmax(0, 1fr))`,
        }}
      >
        {ordered.map((u) => {
          const cfg = STATUS_STYLE[u.status];
          const selected = selection?.selectedIds.has(u.id) ?? false;
          return (
            <button
              key={u.id}
              type="button"
              onClick={(e) => {
                if (selection && (e.shiftKey || e.metaKey || e.ctrlKey)) {
                  selection.onToggle(u.id);
                } else {
                  onSelect?.(u);
                }
              }}
              title={`${u.unitNumber} · ${cfg.label}${u.type ? ' · ' + u.type : ''}${u.facing ? ' · ' + u.facing : ''}`}
              className={cn(
                'flex h-10 items-center justify-center rounded border px-1 text-[11px] font-semibold transition-all hover:-translate-y-0.5 hover:shadow-sm',
                cfg.fill,
                selected && `ring-2 ${cfg.ring}`,
              )}
            >
              {u.unitNumber}
            </button>
          );
        })}
      </div>

      {selection && (
        <p className="text-[11px] text-neutral-500">
          Tip: ⇧/⌘-click a tile to multi-select for bulk actions.
        </p>
      )}
    </div>
  );
}
