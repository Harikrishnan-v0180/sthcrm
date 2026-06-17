'use client';

interface StageItem {
  stage: string;
  displayName: string;
  count: number;
  color?: string;
}

interface LeadsByStagePanelProps {
  stages: StageItem[];
}

/**
 * Brand palette for the five canonical lead-funnel stages. We deliberately
 * stay inside the documented design system (neutral → red anchor, yellow for
 * hot/booked, blue as a single secondary) — no purples or oranges.
 */
const STAGE_COLOR_BY_NAME: Record<string, string> = {
  fresh: '#a3a3a3',
  contacted: '#737373',
  qualified: '#0891b2',
  site_visit_scheduled: '#0284c7',
  site_visit_scheduled_alt: '#0284c7',
  site_visited: '#0369a1',
  negotiation: '#f59e0b',
  booking: '#f59e0b',
  booked: '#dc2626',
  lost: '#9ca3af',
  junk: '#d4d4d4',
};

const FALLBACK_PALETTE = ['#a3a3a3', '#737373', '#0891b2', '#0284c7', '#f59e0b', '#dc2626'];

const SEMANTIC_TO_HEX: Record<string, string> = {
  info: '#0891b2',
  neutral: '#a3a3a3',
  // Stages historically tagged "yellow" mean late-funnel energy — keep it
  // brand-yellow (per design system) instead of remapping to violet.
  yellow: '#f59e0b',
  red: '#dc2626',
  success: '#16a34a',
};

function resolveColor(stage: StageItem, index: number): string {
  if (STAGE_COLOR_BY_NAME[stage.stage]) return STAGE_COLOR_BY_NAME[stage.stage];
  if (stage.color?.startsWith('#')) return stage.color;
  if (stage.color && SEMANTIC_TO_HEX[stage.color]) return SEMANTIC_TO_HEX[stage.color];
  return FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function LeadsByStagePanel({ stages }: LeadsByStagePanelProps) {
  const total = stages.reduce((sum, s) => sum + s.count, 0);

  if (stages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
        <p className="text-sm text-neutral-500">No leads in the pipeline yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {stages.map((s, i) => {
        const pct = total > 0 ? (s.count / total) * 100 : 0;
        const color = resolveColor(s, i);
        return (
          <div key={s.stage} className="rounded-lg px-2 py-2 transition-colors hover:bg-neutral-50">
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex items-center gap-2 truncate text-sm text-neutral-700">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {s.displayName}
              </span>
              <span className="flex items-baseline gap-2">
                <span className="font-display text-sm font-semibold text-neutral-900 tabular-nums">
                  {s.count}
                </span>
                <span className="w-10 text-right text-xs text-neutral-400 tabular-nums">
                  {pct.toFixed(0)}%
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
