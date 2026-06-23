'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  MapPin,
  MessageSquare,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { RolePlayScenario } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface ScenarioSelectProps {
  value: string;
  onChange: (id: string) => void;
  scenarios: RolePlayScenario[];
}

function getScenarioIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('budget')) return Wallet;
  if (n.includes('location')) return MapPin;
  if (n.includes('price') || n.includes('negotiation')) return TrendingDown;
  if (n.includes('competitor')) return Scale;
  if (n.includes('payment')) return CreditCard;
  if (n.includes('site') || n.includes('visit')) return CalendarCheck;
  if (n.includes('investment') || n.includes('return')) return TrendingUp;
  if (n.includes('possession')) return Clock;
  if (n.includes('trust') || n.includes('compliance')) return ShieldCheck;
  return MessageSquare;
}

export function ScenarioSelect({ value, onChange, scenarios }: ScenarioSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedScenario = scenarios.find((s) => s.id === value) ?? null;

  // Close on outside click
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  function handleSelect(id: string) {
    onChange(id);
    setOpen(false);
  }

  const SelectedIcon = selectedScenario ? getScenarioIcon(selectedScenario.name) : null;

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5 text-sm transition-colors focus:outline-none',
          open
            ? 'border-brand-red-500 ring-2 ring-brand-red-100'
            : 'border-neutral-200 hover:border-neutral-300',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {SelectedIcon ? (
            <SelectedIcon className="size-4 shrink-0 text-neutral-500" />
          ) : (
            <MessageSquare className="size-4 shrink-0 text-neutral-400" />
          )}
          <span
            className={cn(
              'truncate',
              selectedScenario ? 'text-neutral-900' : 'text-neutral-400',
            )}
          >
            {selectedScenario?.name ?? 'Select a role-play scenario…'}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-neutral-400 transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg">
          <div className="max-h-72 overflow-y-auto py-1">
            {scenarios.length === 0 ? (
              <p className="px-3 py-3 text-center text-sm text-neutral-400">
                No scenarios available.
              </p>
            ) : (
              scenarios.map((s) => {
                const isSelected = s.id === value;
                const Icon = getScenarioIcon(s.name);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(s.id)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-neutral-50',
                      isSelected && 'bg-brand-red-50',
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-neutral-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-neutral-900">{s.name}</span>
                      {s.description && (
                        <span className="line-clamp-1 block text-xs text-neutral-500">
                          {s.description}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check className="size-4 shrink-0 text-brand-red-500" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
