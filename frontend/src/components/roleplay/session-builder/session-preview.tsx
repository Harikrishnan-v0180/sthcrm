'use client';

import { Eye, MessageCircle, CheckCircle2, Zap } from 'lucide-react';
import type { BuilderPreview } from '@/lib/api/types';

interface Props {
  preview: BuilderPreview;
}

export function SessionPreview({ preview }: Props) {
  const hasContent =
    preview.customerOpening ||
    (preview.keyChallenges && preview.keyChallenges.length > 0) ||
    (preview.successCriteria && preview.successCriteria.length > 0);

  if (!hasContent) return null;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white shadow-sm">
      <div className="border-b border-neutral-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <Eye className="size-4 text-neutral-500" />
          <p className="text-sm font-semibold text-neutral-800">Session Preview</p>
        </div>
        <p className="mt-0.5 text-xs text-neutral-400">What to expect in your practice session</p>
      </div>

      <div className="divide-y divide-neutral-50">
        {preview.customerOpening && (
          <div className="px-5 py-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Customer Opening</p>
            <div className="flex items-start gap-3 rounded-xl bg-violet-50 px-3.5 py-3">
              <MessageCircle className="mt-0.5 size-3.5 shrink-0 text-violet-400" />
              <p className="text-xs italic text-violet-800">"{preview.customerOpening}"</p>
            </div>
          </div>
        )}

        {preview.expectedObjections > 0 && (
          <div className="flex items-center justify-between px-5 py-3">
            <p className="text-xs text-neutral-500">Expected objections</p>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
              ~{preview.expectedObjections}
            </span>
          </div>
        )}

        {preview.keyChallenges && preview.keyChallenges.length > 0 && (
          <div className="px-5 py-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Key Challenges</p>
            <ul className="space-y-1.5">
              {preview.keyChallenges.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-neutral-600">
                  <Zap className="mt-0.5 size-3 shrink-0 text-amber-400" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview.successCriteria && preview.successCriteria.length > 0 && (
          <div className="px-5 py-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Success Criteria</p>
            <ul className="space-y-1.5">
              {preview.successCriteria.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-neutral-600">
                  <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-400" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
