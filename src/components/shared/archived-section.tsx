'use client';

import { useState, type ReactNode } from 'react';
import { Archive, ChevronDown, ChevronUp, ArchiveRestore } from 'lucide-react';

interface ArchivedItem {
  id: string;
}

interface ArchivedSectionProps<T extends ArchivedItem> {
  items: T[];
  /** Render the body of one archived card (name, badges, etc.). */
  renderItem: (item: T) => ReactNode;
  /** Called when the user clicks the restore button on a card. */
  onRestore: (item: T) => void;
  /** Called when the user clicks the card body (e.g. open detail). Optional. */
  onItemClick?: (item: T) => void;
  /** Override label suffix; default "Archived". */
  label?: string;
  /**
   * Controlled-open state. When provided, the parent owns expansion and can
   * gate the underlying archived data fetch on it ({@code enabled: open}).
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional override for the header count when items haven't loaded yet. */
  countOverride?: number;
}

export function ArchivedSection<T extends ArchivedItem>({
  items,
  renderItem,
  onRestore,
  onItemClick,
  label = 'Archived',
  open: controlledOpen,
  onOpenChange,
  countOverride,
}: ArchivedSectionProps<T>) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  // When uncontrolled we hide if there's nothing to show. When controlled,
  // the parent decides — even an empty list is fine because the header
  // doubles as the "load archived" toggle.
  if (!isControlled && items.length === 0) return null;

  const count = countOverride ?? items.length;

  return (
    <div className="mt-6 border-t border-neutral-200 pt-4">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm text-neutral-600 transition-colors hover:text-neutral-900"
      >
        <Archive className="size-4" />
        <span>
          {label}
          {count > 0 && ` (${count})`}
        </span>
        {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
      </button>

      {open && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="group flex items-start justify-between gap-2 rounded-lg border border-neutral-200 bg-white p-3 opacity-80 transition-opacity hover:opacity-100"
            >
              <div
                role={onItemClick ? 'button' : undefined}
                tabIndex={onItemClick ? 0 : undefined}
                onClick={onItemClick ? () => onItemClick(item) : undefined}
                onKeyDown={
                  onItemClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onItemClick(item);
                        }
                      }
                    : undefined
                }
                className={`min-w-0 flex-1 text-left ${
                  onItemClick ? 'cursor-pointer' : ''
                }`}
              >
                {renderItem(item)}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRestore(item);
                }}
                className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                title="Restore"
                aria-label="Restore"
              >
                <ArchiveRestore className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
