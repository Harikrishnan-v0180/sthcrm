'use client';

import { Lightbulb } from 'lucide-react';

interface CoachingRecommendationCardProps {
  recommendation: string | null;
}

export function CoachingRecommendationCard({ recommendation }: CoachingRecommendationCardProps) {
  if (!recommendation) return null;

  // Split on newlines or ". " to create readable paragraphs
  const paragraphs = recommendation
    .split(/\n+/)
    .map(p => p.trim())
    .filter(Boolean);

  return (
    <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <Lightbulb className="size-4 text-violet-500" />
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
          Coaching Recommendation
        </p>
      </div>
      <div className="space-y-2">
        {paragraphs.map((para, i) => (
          <p key={i} className="text-xs leading-relaxed text-violet-800">
            {para}
          </p>
        ))}
      </div>
    </div>
  );
}
