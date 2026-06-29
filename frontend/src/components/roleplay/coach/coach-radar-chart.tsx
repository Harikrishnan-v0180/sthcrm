'use client';

import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer,
} from 'recharts';
import type { CategoryScore } from '@/lib/api/types';

const CAT_LABELS: Record<string, string> = {
  OPENING_AND_PROFESSIONALISM: 'Opening',
  LEAD_QUALIFICATION: 'Qualification',
  ACTIVE_LISTENING: 'Listening',
  PROJECT_KNOWLEDGE: 'Knowledge',
  OBJECTION_HANDLING: 'Objections',
  COMMUNICATION_CLARITY: 'Clarity',
  COMPLIANCE_AND_ACCURACY: 'Compliance',
  CLOSING_AND_NEXT_ACTION: 'Closing',
};

interface CoachRadarChartProps {
  categoryScores: CategoryScore[];
}

export function CoachRadarChart({ categoryScores }: CoachRadarChartProps) {
  const data = categoryScores.map(cs => ({
    subject: CAT_LABELS[cs.category] ?? cs.category,
    value: cs.maximumScore > 0 ? Math.round((cs.score / cs.maximumScore) * 100) : 0,
  }));

  if (data.length === 0) return null;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">
        Category Scores
      </p>
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data} margin={{ top: 8, right: 20, bottom: 8, left: 20 }}>
          <PolarGrid stroke="#f1f5f9" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fontSize: 10, fill: '#94a3b8' }}
          />
          <Radar
            name="Score"
            dataKey="value"
            stroke="#7c3aed"
            fill="#7c3aed"
            fillOpacity={0.15}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
