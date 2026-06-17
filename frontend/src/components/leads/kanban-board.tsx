'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  DndContext,
  DragOverlay,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { pipelineApi, leadsApi } from '@/lib/api/client';
import type {
  KanbanLeadCard,
  KanbanColumnResponse,
  KanbanResponse,
  ProblemDetail,
} from '@/lib/api/types';
import { KanbanLeadCardComponent } from '@/components/leads/kanban-lead-card';
import { LossReasonModal } from '@/components/leads/loss-reason-modal';
import { Badge } from '@/components/ui/badge';
import { AxiosError } from 'axios';

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

interface KanbanBoardProps {
  projectId?: string;
}

export function KanbanBoard({ projectId }: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const [activeLead, setActiveLead] = useState<KanbanLeadCard | null>(null);
  const [lossModalOpen, setLossModalOpen] = useState(false);
  const [pendingMove, setPendingMove] = useState<{
    leadId: string;
    toStage: string;
    stageName: string;
  } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  const { data: kanban, isLoading } = useQuery({
    queryKey: ['kanban', projectId],
    queryFn: () => pipelineApi.kanban(projectId).then((res) => res.data),
  });

  const moveMutation = useMutation({
    mutationFn: (params: { leadId: string; toStage: string; reason?: string }) =>
      leadsApi.moveStage(params.leadId, {
        toStage: params.toStage as KanbanLeadCard['temperature'] extends string ? string : never,
        reason: params.reason,
      } as never),
    onMutate: async ({ leadId, toStage }) => {
      // Optimistic update: move the card immediately so the UI feels instant.
      await queryClient.cancelQueries({ queryKey: ['kanban', projectId] });
      const previous = queryClient.getQueryData<KanbanResponse>(['kanban', projectId]);
      if (previous) {
        const next = moveCardInKanban(previous, leadId, toStage);
        queryClient.setQueryData(['kanban', projectId], next);
      }
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['kanban', projectId], context.previous);
      }
      toast.error(extractErrorMessage(error));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['kanban', projectId] });
    },
  });

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const lead = event.active.data.current?.lead as KanbanLeadCard;
    setActiveLead(lead ?? null);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveLead(null);
      const { active, over } = event;
      if (!over) return;

      const leadId = active.id as string;
      const toStage = over.id as string;

      const currentColumn = kanban?.columns.find((col) => col.leads.some((l) => l.id === leadId));
      if (!currentColumn || currentColumn.stage === toStage) return;

      if (toStage === 'lost' || toStage === 'junk') {
        const targetCol = kanban?.columns.find((col) => col.stage === toStage);
        setPendingMove({
          leadId,
          toStage,
          stageName: targetCol?.displayName ?? toStage,
        });
        setLossModalOpen(true);
        return;
      }

      moveMutation.mutate({ leadId, toStage });
    },
    [kanban, moveMutation],
  );

  async function handleLossReasonConfirm(reason: string) {
    if (!pendingMove) return;
    moveMutation.mutate({
      leadId: pendingMove.leadId,
      toStage: pendingMove.toStage,
      reason,
    });
    setLossModalOpen(false);
    setPendingMove(null);
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!kanban || kanban.columns.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
        <p className="text-sm text-neutral-600">No pipeline stages configured.</p>
      </div>
    );
  }

  return (
    <>
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4 sm:gap-4 [-webkit-overflow-scrolling:touch]">
          {kanban.columns.map((column) => (
            <KanbanColumn key={column.stage} column={column} />
          ))}
        </div>

        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
          {activeLead ? (
            <div className="w-64 rotate-1 scale-[1.03] shadow-xl ring-1 ring-brand-red-300">
              <KanbanLeadCardComponent lead={activeLead} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <LossReasonModal
        open={lossModalOpen}
        onOpenChange={(open) => {
          setLossModalOpen(open);
          if (!open) setPendingMove(null);
        }}
        stageName={pendingMove?.stageName ?? 'Lost'}
        onConfirm={handleLossReasonConfirm}
      />
    </>
  );
}

function moveCardInKanban(
  kanban: KanbanResponse,
  leadId: string,
  toStage: string,
): KanbanResponse {
  let movedCard: KanbanLeadCard | undefined;
  const columnsAfterRemove = kanban.columns.map((col) => {
    const idx = col.leads.findIndex((l) => l.id === leadId);
    if (idx === -1) return col;
    movedCard = col.leads[idx];
    return {
      ...col,
      count: Math.max(0, col.count - 1),
      leads: col.leads.filter((_, i) => i !== idx),
    };
  });
  if (!movedCard) return kanban;
  return {
    ...kanban,
    columns: columnsAfterRemove.map((col) =>
      col.stage === toStage
        ? { ...col, count: col.count + 1, leads: [movedCard!, ...col.leads] }
        : col,
    ),
  };
}

function KanbanColumn({ column }: { column: KanbanColumnResponse }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage });

  return (
    <div
      ref={setNodeRef}
      data-stage={column.stage}
      className={`flex w-60 min-w-[240px] sm:w-64 sm:min-w-[256px] flex-shrink-0 flex-col rounded-lg border bg-neutral-50 transition-all duration-200 ${
        isOver
          ? 'border-brand-red-300 border-dashed bg-brand-red-50/40 scale-[1.01]'
          : 'border-neutral-200'
      }`}
    >
      <div className="border-brand-red-600 border-b-2 px-3 py-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-neutral-900">{column.displayName}</h3>
          <Badge variant="outline" className="bg-neutral-100 text-xs text-neutral-600">
            {column.count}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-2">
        {column.leads.length === 0 ? (
          <p className="py-8 text-center text-xs text-neutral-400">Drop leads here</p>
        ) : (
          column.leads.map((lead) => <KanbanLeadCardComponent key={lead.id} lead={lead} />)
        )}
      </div>
    </div>
  );
}
