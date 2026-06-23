'use client';

import { cn } from '@/lib/utils';
import type { RolePlayDifficulty } from '@/lib/api/types';

const OPTIONS: { value: RolePlayDifficulty; label: string; level: string; desc: string }[] = [
  { value: 'BEGINNER', label: 'Beginner', level: '1/5', desc: 'Friendly, few objections' },
  { value: 'INTERMEDIATE', label: 'Intermediate', level: '2/5', desc: 'Some probing questions' },
  { value: 'ADVANCED', label: 'Advanced', level: '3/5', desc: 'Demanding, multiple objections' },
  { value: 'EXPERT', label: 'Expert', level: '4/5', desc: 'Challenges every claim' },
];

interface DifficultySelectorProps {
  value: RolePlayDifficulty;
  onChange: (value: RolePlayDifficulty) => void;
  dark?: boolean;
}

export function DifficultySelector({ value, onChange, dark }: DifficultySelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {OPTIONS.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex flex-col items-center gap-0.5 rounded-lg border px-3 py-2.5 text-center text-sm transition-colors',
              dark
                ? isSelected
                  ? 'border-[#8b5cf6]/50 bg-[#8b5cf6]/15 text-[#c084fc]'
                  : 'border-white/10 bg-white/[0.04] text-[#b7b1c5] hover:bg-white/[0.07]'
                : isSelected
                  ? 'border-brand-red-500 bg-brand-red-50 text-brand-red-700'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50',
            )}
          >
            <span
              className={cn(
                'text-base font-bold tabular-nums',
                dark
                  ? isSelected ? 'text-[#8b5cf6]' : 'text-[#b7b1c5]/40'
                  : isSelected ? 'text-brand-red-600' : 'text-neutral-400',
              )}
            >
              {opt.level}
            </span>
            <span className="font-medium leading-tight">{opt.label}</span>
            <span
              className={cn(
                'hidden text-[10px] leading-tight sm:block',
                dark
                  ? isSelected ? 'text-[#8b5cf6]/70' : 'text-[#b7b1c5]/30'
                  : isSelected ? 'text-brand-red-500' : 'text-neutral-400',
              )}
            >
              {opt.desc}
            </span>
          </button>
        );
      })}
    </div>
  );
}
