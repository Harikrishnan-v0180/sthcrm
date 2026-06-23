'use client';

import { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Search } from 'lucide-react';
import type { ProjectResponse } from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface ProjectComboboxProps {
  value: string;
  onChange: (id: string) => void;
  projects: ProjectResponse[];
  loading?: boolean;
}

export function ProjectCombobox({ value, onChange, projects, loading }: ProjectComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedProject = projects.find((p) => p.id === value) ?? null;

  const filtered = projects.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.city ?? '').toLowerCase().includes(q) ||
      (p.address ?? '').toLowerCase().includes(q)
    );
  });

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

  // Focus search input after dropdown opens
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => searchRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [open]);

  function handleSelect(id: string) {
    onChange(id);
    setOpen(false);
    setSearch('');
  }

  function buildSubtitle(p: ProjectResponse): string | null {
    const parts: string[] = [];
    if (p.city) parts.push(p.city);
    if (p.state) parts.push(p.state);
    const location = parts.join(', ');
    const status = p.status
      ? p.status
          .split('_')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ')
      : null;
    if (location && status) return `${location} · ${status}`;
    if (location) return location;
    if (status) return status;
    return null;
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
          <Building2 className="size-4 shrink-0 text-neutral-400" />
          <span
            className={cn(
              'truncate',
              selectedProject ? 'text-neutral-900' : 'text-neutral-400',
            )}
          >
            {loading && !value
              ? 'Loading projects…'
              : (selectedProject?.name ?? 'Select a project…')}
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
          {/* Search */}
          <div className="border-b border-neutral-100 px-3 py-2">
            <div className="flex items-center gap-2">
              <Search className="size-4 shrink-0 text-neutral-400" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects…"
                className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
            </div>
          </div>

          {/* List */}
          <div className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-center text-sm text-neutral-400">No projects found.</p>
            ) : (
              filtered.map((p) => {
                const isSelected = p.id === value;
                const subtitle = buildSubtitle(p);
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
                    <Building2 className="size-4 shrink-0 text-neutral-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-neutral-900">
                        {p.name}
                      </span>
                      {subtitle && (
                        <span className="block truncate text-xs text-neutral-500">{subtitle}</span>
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
