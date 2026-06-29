'use client';

import { cn } from '@/lib/utils';
import { useProjectsAtGlance } from '@/hooks/use-dashboard-snapshot';
import { DashboardWidgetCard } from './dashboard-widget-card';

export function ProjectsAtGlance() {
  const { data, isLoading } = useProjectsAtGlance();

  return (
    <DashboardWidgetCard title="Projects at a Glance" noPadding>
      {isLoading || !data ? (
        <div className="space-y-2 px-5 pb-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-secondary" />
          ))}
        </div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-5 py-2 text-left font-medium">Project</th>
              <th className="px-2 py-2 text-right font-medium">Units</th>
              <th className="px-2 py-2 text-right font-medium">Sold%</th>
              <th className="px-5 py-2 text-right font-medium">Demand</th>
            </tr>
          </thead>
          <tbody>
            {data.projects.map((p) => (
              <tr key={p.projectId} className="border-b border-border/50 hover:bg-secondary/50 transition-colors">
                <td className="px-5 py-2.5">
                  <div className="font-medium text-foreground truncate max-w-[120px]">{p.name}</div>
                  <div className="text-[10px] text-muted-foreground capitalize">{p.status.replace(/_/g, ' ')}</div>
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">{p.availableUnits}/{p.totalInventory}</td>
                <td className="px-2 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <div className="w-16 h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#5b5ceb]"
                        style={{ width: `${Math.min(Number(p.soldPercent), 100)}%` }}
                      />
                    </div>
                    <span className="tabular-nums">{Number(p.soldPercent).toFixed(0)}%</span>
                  </div>
                </td>
                <td className="px-5 py-2.5 text-right tabular-nums">
                  <span className={cn(
                    'rounded-full px-1.5 py-0.5 font-medium',
                    p.riskStatus === 'HIGH' ? 'bg-emerald-50 text-emerald-700' :
                    p.riskStatus === 'MEDIUM' ? 'bg-amber-50 text-amber-700' :
                    'bg-secondary text-muted-foreground',
                  )}>
                    {p.leadDemand}
                  </span>
                </td>
              </tr>
            ))}
            {data.projects.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-muted-foreground">No projects</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </DashboardWidgetCard>
  );
}
