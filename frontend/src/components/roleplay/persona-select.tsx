'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Users } from 'lucide-react';
import type { RolePlayPersona } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface PersonaSelectProps {
  value: string;
  onChange: (id: string) => void;
  personas: RolePlayPersona[];
}

function getPersonaEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('budget')) return '💰';
  if (n.includes('first')) return '🏠';
  if (n.includes('investor')) return '📈';
  if (n.includes('nri')) return '✈️';
  if (n.includes('family')) return '👨‍👩‍👧';
  if (n.includes('sceptic') || n.includes('skeptic')) return '🤔';
  if (n.includes('urgent')) return '⚡';
  if (n.includes('comparison') || n.includes('shopper')) return '🔍';
  return '👤';
}

export function PersonaSelect({ value, onChange, personas }: PersonaSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedPersona = personas.find((p) => p.id === value) ?? null;
  const selectedEmoji = selectedPersona ? getPersonaEmoji(selectedPersona.name) : null;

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
          {selectedEmoji ? (
            <span className="text-base leading-none">{selectedEmoji}</span>
          ) : (
            <Users className="size-4 shrink-0 text-neutral-400" />
          )}
          <span
            className={cn(
              'truncate',
              selectedPersona ? 'text-neutral-900' : 'text-neutral-400',
            )}
          >
            {selectedPersona?.name ?? 'Select a customer persona…'}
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
            {personas.length === 0 ? (
              <p className="px-3 py-3 text-center text-sm text-neutral-400">
                No personas available.
              </p>
            ) : (
              personas.map((p) => {
                const isSelected = p.id === value;
                const emoji = getPersonaEmoji(p.name);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelect(p.id)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-neutral-50',
                      isSelected && 'bg-brand-red-50',
                    )}
                  >
                    <span className="text-lg leading-none">{emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-neutral-900">{p.name}</span>
                      {p.description && (
                        <span className="line-clamp-2 block text-xs text-neutral-500">
                          {p.description}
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

      {/* Selected persona preview card */}
      {value && selectedPersona && (
        <div className="mt-2 flex items-start gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5">
          <span className="shrink-0 text-xl leading-none">{selectedEmoji}</span>
          <div className="min-w-0">
            <div className="text-sm font-medium text-neutral-900">{selectedPersona.name}</div>
            {selectedPersona.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-neutral-500">
                {selectedPersona.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
