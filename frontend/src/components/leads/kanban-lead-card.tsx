'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive } from 'lucide-react';
import { AxiosError } from 'axios';
import { Badge } from '@/components/ui/badge';
import { TEMPERATURE_CONFIG } from '@/components/leads/lead-config';
import { leadsApi } from '@/lib/api/client';
import type { KanbanLeadCard as KanbanLeadCardType, ProblemDetail } from '@/lib/api/types';

function formatFollowup(dateStr: string | null): string | null {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function KanbanLeadCardComponent({ lead }: { lead: KanbanLeadCardType }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
    data: { lead },
  });

  // Discriminate click vs drag: if the pointer didn't move significantly between
  // down and up, treat it as a click and open the lead. Same threshold the
  // DndContext PointerSensor uses (distance: 6).
  const downXRef = useRef(0);
  const downYRef = useRef(0);
  const movedRef = useRef(false);

  function handlePointerDown(e: React.PointerEvent) {
    downXRef.current = e.clientX;
    downYRef.current = e.clientY;
    movedRef.current = false;
  }

  function handlePointerUp(e: React.PointerEvent) {
    const dx = Math.abs(e.clientX - downXRef.current);
    const dy = Math.abs(e.clientY - downYRef.current);
    if (dx > 6 || dy > 6) movedRef.current = true;
  }

  function handleCardClick() {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    router.push(`/leads/${lead.id}`);
  }

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
    transition: isDragging ? 'none' : 'box-shadow 0.18s ease, transform 0.18s ease',
  };

  const archive = useMutation({
    mutationFn: () => leadsApi.archive(lead.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      queryClient.invalidateQueries({ queryKey: ['leads-archived'] });
      toast.success(`"${lead.fullName}" archived`);
    },
    onError: (error) => {
      const axiosError = error as AxiosError<ProblemDetail>;
      toast.error(axiosError.response?.data?.detail ?? 'Failed to archive');
    },
  });

  return (
    <div
      ref={setNodeRef}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          router.push(`/leads/${lead.id}`);
        }
      }}
      className="group relative cursor-pointer rounded-lg border border-neutral-200 bg-white p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-brand-red-500"
    >
      {/* Drag-handle layer covers the card body; quick-action buttons sit above with stopPropagation. */}
      <div {...listeners} {...attributes} className="absolute inset-0" aria-hidden="true" />

      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-neutral-900">{lead.fullName}</p>
          <p className="mt-0.5 truncate text-xs text-neutral-500">{lead.phone}</p>
        </div>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            archive.mutate();
          }}
          className="z-10 hidden rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 group-hover:flex"
          title="Archive lead"
          aria-label="Archive lead"
        >
          <Archive className="size-3.5" />
        </button>
      </div>

      <div className="relative mt-2 flex flex-wrap items-center gap-1.5">
        {lead.score !== null && (
          <Badge variant="outline" className="bg-info-50 text-info-600 text-xs">
            {lead.score}
          </Badge>
        )}
        {lead.temperature && (
          <Badge variant="outline" className={TEMPERATURE_CONFIG[lead.temperature]?.className}>
            {TEMPERATURE_CONFIG[lead.temperature]?.label}
          </Badge>
        )}
        <span className="text-xs text-neutral-400">{lead.daysInStage}d</span>
      </div>

      {lead.nextFollowupAt && (
        <p className="relative mt-1.5 text-xs text-neutral-400">
          Follow-up: {formatFollowup(lead.nextFollowupAt)}
        </p>
      )}
    </div>
  );
}
