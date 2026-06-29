'use client';

import { Check, User, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AvatarGender } from '@/lib/api/types';

export const MALE_AVATAR_ASSET_KEY = 'male-hari-v1';
export const MALE_AVATAR_DISPLAY_NAME = 'Hari';

interface AvatarOption {
  value: AvatarGender;
  label: string;
  voice: string;
  posterSrc?: string;
  emoji?: string;
}

const OPTIONS: AvatarOption[] = [
  {
    value: 'MALE',
    label: 'Male AI Customer',
    voice: 'Male voice',
    // Simple icon on setup — animated character appears only inside the session
  },
  {
    value: 'FEMALE',
    label: 'Female AI Customer',
    voice: 'Female voice',
  },
];

function getVoiceLabel(gender: AvatarGender, language?: string): string {
  if (language === 'en-IN') {
    return gender === 'MALE' ? 'Mani' : 'Simran';
  }
  return gender === 'MALE' ? 'Male voice' : 'Female voice';
}

interface AvatarSelectorProps {
  value: AvatarGender;
  onChange: (value: AvatarGender) => void;
  dark?: boolean;
  language?: string;
}

export function AvatarSelector({ value, onChange, dark, language }: AvatarSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {OPTIONS.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative flex flex-col items-center gap-2 rounded-xl border px-4 py-4 text-center transition-colors',
              dark
                ? isSelected
                  ? 'border-[#8b5cf6]/50 bg-[#8b5cf6]/15'
                  : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.07]'
                : isSelected
                  ? 'border-brand-red-500 bg-brand-red-50'
                  : 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50',
            )}
          >
            {isSelected && (
              <span
                className={cn(
                  'absolute right-2 top-2 flex size-5 items-center justify-center rounded-full',
                  dark ? 'bg-[#8b5cf6]' : 'bg-brand-red-600',
                )}
              >
                <Check className="size-3 text-white" />
              </span>
            )}
            <div
              className={cn(
                'flex size-14 items-center justify-center rounded-full',
                dark
                  ? isSelected ? 'bg-[#8b5cf6]/25' : 'bg-white/[0.06]'
                  : isSelected ? 'bg-brand-red-100' : 'bg-neutral-100',
              )}
            >
              {opt.value === 'MALE' ? (
                <User className={cn('size-7', isSelected
                  ? dark ? 'text-[#c084fc]' : 'text-brand-red-600'
                  : 'text-neutral-500')} />
              ) : (
                <UserRound className={cn('size-7', isSelected
                  ? dark ? 'text-[#c084fc]' : 'text-brand-red-600'
                  : 'text-neutral-500')} />
              )}
            </div>
            <span
              className={cn(
                'text-sm font-medium',
                dark
                  ? isSelected
                    ? 'text-[#c084fc]'
                    : 'text-[#b7b1c5]'
                  : isSelected
                    ? 'text-brand-red-700'
                    : 'text-neutral-800',
              )}
            >
              {opt.label}
            </span>
            <span
              className={cn(
                'text-xs',
                dark
                  ? isSelected
                    ? 'text-[#8b5cf6]/70'
                    : 'text-[#b7b1c5]/40'
                  : isSelected
                    ? 'text-brand-red-500'
                    : 'text-neutral-400',
              )}
            >
              {getVoiceLabel(opt.value, language)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
