'use client';

import { useMemo } from 'react';
import { Grid3x3 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { projectsApi } from '@/lib/api/client';
import type { TowerResponse, UnitResponse, UnitStatus } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface UnitHeatmapProps {
  projectId: string;
  towers: TowerResponse[];
  onSelect?: (unit: UnitResponse) => void;
}

/**
 * Compact colour key per unit status — same palette as the existing table
 * badges but solid-filled because each cell is small. Tooltip text shows
 * the human label on hover.
 */
const STATUS_STYLE: Record<UnitStatus, { fill: string; label: string }> = {
  available: { fill: 'bg-emerald-500 text-white', label: 'Available' },
  blocked: { fill: 'bg-amber-500 text-white', label: 'Blocked' },
  held: { fill: 'bg-blue-500 text-white', label: 'Held' },
  booked: { fill: 'bg-violet-500 text-white', label: 'Booked' },
  registered: { fill: 'bg-indigo-700 text-white', label: 'Registered' },
  cancelled: { fill: 'bg-neutral-300 text-neutral-700', label: 'Cancelled' },
};

export function UnitHeatmap({ projectId, towers, onSelect }: UnitHeatmapProps) {
  // Pull *all* units in one shot — heatmap needs the whole project
  // visualised. The backend already filters by tenant + soft-delete; size
  // 1000 is plenty (typical project has <500 units).
  const { data: page, isLoading } = useQuery({
    queryKey: ['units', projectId, 'heatmap'],
    queryFn: () =>
      projectsApi
        .units(projectId, { page: 0, size: 1000 })
        .then((r) => r.data),
  });

  const grouped = useMemo(() => {
    const out = new Map<string, Map<number, UnitResponse[]>>();
    for (const u of page?.content ?? []) {
      const tKey = u.towerId ?? 'no-tower';
      const fKey = u.floor ?? 0;
      if (!out.has(tKey)) out.set(tKey, new Map());
      const floors = out.get(tKey)!;
      if (!floors.has(fKey)) floors.set(fKey, []);
      floors.get(fKey)!.push(u);
    }
    // Sort each floor's units by unit number for stable visual order.
    for (const floors of out.values()) {
      for (const [, units] of floors) {
        units.sort((a, b) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }));
      }
    }
    return out;
  }, [page?.content]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
        Loading inventory…
      </div>
    );
  }

  if (!page?.content?.length) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center">
        <Grid3x3 className="mx-auto mb-2 size-6 text-neutral-400" />
        <p className="text-sm font-medium text-neutral-900">No units yet</p>
        <p className="mt-1 text-xs text-neutral-500">
          Bulk-upload units to see the inventory heatmap.
        </p>
      </div>
    );
  }

  const towerById = new Map(towers.map((t) => [t.id, t]));

  return (
    <div className="flex flex-col gap-5">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs">
        <span className="font-medium text-neutral-700">Legend:</span>
        {Object.entries(STATUS_STYLE).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cn('inline-block size-3 rounded', v.fill)} />
            <span className="text-neutral-600">{v.label}</span>
          </span>
        ))}
      </div>

      {Array.from(grouped.entries()).map(([towerId, floorsMap]) => {
        const tower = towerId === 'no-tower' ? null : towerById.get(towerId);
        const towerLabel = tower ? tower.name : 'Unassigned';
        // Render floors top-to-bottom (highest first) — matches how a building looks IRL.
        const floors = Array.from(floorsMap.entries()).sort((a, b) => b[0] - a[0]);
        return (
          <div
            key={towerId}
            className="overflow-hidden rounded-lg border border-neutral-200 bg-white"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50 px-4 py-2.5">
              <h4 className="text-sm font-semibold text-neutral-900">{towerLabel}</h4>
              <span className="text-xs text-neutral-500">
                {Array.from(floorsMap.values()).reduce((sum, us) => sum + us.length, 0)} units
              </span>
            </div>
            <div className="space-y-1.5 p-3">
              {floors.map(([floor, units]) => (
                <div key={floor} className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-right text-[11px] font-mono text-neutral-500">
                    F{floor}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {units.map((u) => {
                      const cfg = STATUS_STYLE[u.status];
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => onSelect?.(u)}
                          title={`${u.unitNumber} · ${cfg.label}${u.bhkConfig ? ' · ' + u.bhkConfig : ''}`}
                          className={cn(
                            'flex h-7 min-w-[42px] items-center justify-center rounded px-1.5 text-[10px] font-semibold transition-transform hover:scale-110',
                            cfg.fill,
                          )}
                        >
                          {u.unitNumber}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
