'use client';

import { Bot, Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ConversationStartMode } from '@/lib/api/types';

const OPTIONS: {
  value: ConversationStartMode;
  label: string;
  desc: string;
  Icon: React.ElementType;
}[] = [
  {
    value: 'AI_STARTS',
    label: 'AI Starts',
    desc: 'The AI customer opens the conversation.',
    Icon: Bot,
  },
  {
    value: 'EMPLOYEE_STARTS',
    label: 'You Start',
    desc: 'Microphone listens immediately after session begins.',
    Icon: Mic,
  },
];

interface StartModeSelectorProps {
  value: ConversationStartMode;
  onChange: (value: ConversationStartMode) => void;
  dark?: boolean;
}

export function StartModeSelector({ value, onChange, dark }: StartModeSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {OPTIONS.map((opt) => {
        const isSelected = opt.value === value;
        const { Icon } = opt;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border px-3 py-3 text-left transition-colors',
              dark
                ? isSelected
                  ? 'border-[#8b5cf6]/50 bg-[#8b5cf6]/15'
                  : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.07]'
                : isSelected
                  ? 'border-brand-red-500 bg-brand-red-50'
                  : 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50',
            )}
          >
            <Icon
              className={cn(
                'size-4',
                dark
                  ? isSelected ? 'text-[#8b5cf6]' : 'text-[#b7b1c5]/40'
                  : isSelected ? 'text-brand-red-600' : 'text-neutral-400',
              )}
            />
            <span
              className={cn(
                'text-sm font-medium',
                dark
                  ? isSelected ? 'text-[#c084fc]' : 'text-[#b7b1c5]'
                  : isSelected ? 'text-brand-red-700' : 'text-neutral-800',
              )}
            >
              {opt.label}
            </span>
            <span
              className={cn(
                'text-xs leading-snug',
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
