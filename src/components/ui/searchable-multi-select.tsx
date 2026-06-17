'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableMultiSelectProps {
  options: SearchableOption[];
  /** Currently selected option values, in pick order. */
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  emptyMessage?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Multi-select variant of SearchableSelect. Selected options render as
 * removable chips inside the trigger; the dropdown filters by name/sublabel
 * and toggles items on click. Same self-contained Popover-less pattern.
 */
export function SearchableMultiSelect({
  options,
  value,
  onChange,
  placeholder = 'Add team members...',
  emptyMessage = 'No results',
  className,
  disabled,
}: SearchableMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => value.map((v) => options.find((o) => o.value === v)).filter(Boolean) as SearchableOption[],
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? options.filter(
          (o) =>
            o.label.toLowerCase().includes(q) ||
            (o.sublabel && o.sublabel.toLowerCase().includes(q))
        )
      : options;
    return list;
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  function toggle(v: string) {
    if (value.includes(v)) {
      onChange(value.filter((x) => x !== v));
    } else {
      onChange([...value, v]);
    }
  }

  function remove(v: string) {
    onChange(value.filter((x) => x !== v));
  }

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex min-h-9 w-full items-center justify-between rounded-md border border-neutral-200 bg-white px-2 py-1 text-sm shadow-xs transition-colors',
          'hover:border-neutral-300 focus:border-brand-red-500 focus:ring-brand-red-500/20 focus:ring-2 focus:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        <div className="flex flex-1 flex-wrap items-center gap-1 text-left">
          {selected.length === 0 ? (
            <span className="px-1 text-neutral-400">{placeholder}</span>
          ) : (
            selected.map((s) => (
              <span
                key={s.value}
                className="bg-brand-yellow-100 text-brand-yellow-800 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium"
              >
                {s.label}
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`Remove ${s.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(s.value);
                  }}
                  className="hover:bg-brand-yellow-200 rounded p-0.5"
                >
                  <X className="size-3" />
                </span>
              </span>
            ))
          )}
        </div>
        <ChevronsUpDown className="ml-2 size-4 shrink-0 text-neutral-400" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-neutral-200 bg-white shadow-lg ring-1 ring-black/5">
          <div className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2">
            <Search className="size-4 shrink-0 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search..."
              className="flex-1 bg-transparent text-sm placeholder:text-neutral-400 focus:outline-none"
              autoFocus
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-500">{emptyMessage}</div>
            ) : (
              filtered.map((o) => {
                const isSelected = value.includes(o.value);
                return (
                  <button
                    type="button"
                    key={o.value}
                    onClick={() => toggle(o.value)}
                    className={cn(
                      'flex w-full items-start justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-100',
                      isSelected && 'bg-neutral-100'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-neutral-900">{o.label}</div>
                      {o.sublabel && (
                        <div className="truncate text-xs text-neutral-500">{o.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="ml-2 size-4 shrink-0 text-brand-red-600" />}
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
