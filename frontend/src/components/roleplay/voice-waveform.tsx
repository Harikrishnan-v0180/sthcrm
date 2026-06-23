'use client';

import { cn } from '@/lib/utils';

const BAR_HEIGHTS = [0.38, 0.6, 0.82, 1.0, 0.72, 1.2, 0.9, 1.1, 0.65, 1.0, 0.78, 0.55, 0.42];
const BAR_DELAYS = [0, 0.07, 0.14, 0.05, 0.18, 0.1, 0.22, 0.03, 0.15, 0.08, 0.2, 0.12, 0.25];

interface VoiceWaveformProps {
  isActive: boolean;
  variant: 'employee' | 'ai';
  className?: string;
}

export function VoiceWaveform({ isActive, variant, className }: VoiceWaveformProps) {
  const barColor =
    variant === 'employee'
      ? isActive
        ? 'bg-rp-cyan'
        : 'bg-rp-cyan/30'
      : isActive
        ? 'bg-rp-violet'
        : 'bg-rp-violet/30';

  return (
    <div className={cn('flex items-center justify-center gap-[3px]', className)}>
      {BAR_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className={cn('w-[3px] rounded-full transition-colors duration-300', barColor)}
          style={{
            height: `${Math.round(h * 28)}px`,
            transformOrigin: 'center bottom',
            animation: isActive
              ? `rp-waveform-bar ${0.45 + h * 0.35}s ease-in-out ${BAR_DELAYS[i]}s infinite`
              : 'none',
            transform: isActive ? undefined : 'scaleY(0.15)',
          }}
        />
      ))}
    </div>
  );
}
