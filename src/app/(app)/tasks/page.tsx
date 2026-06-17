'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Plus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  SkipForward,
  ClipboardList,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { tasksApi, usersApi } from '@/lib/api/client';
import type {
  MyDayResponse,
  PageResponse,
  RescheduleTaskRequest,
  TaskResponse,
  TaskStatus,
  TaskType,
  UserResponse,
} from '@/lib/api/types';
import { TaskCard } from '@/components/tasks/task-card';
import { ArchivedSection } from '@/components/shared/archived-section';
import { CreateTaskDrawer } from '@/components/tasks/create-task-drawer';
import { CompleteTaskDrawer } from '@/components/tasks/complete-task-drawer';
import {
  SkipTaskDialog,
  RescheduleTaskDialog,
} from '@/components/tasks/task-action-dialogs';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// ── Constants ─────────────────────────────────────────────

const TASK_TYPE_OPTIONS: { value: TaskType; label: string }[] = [
  { value: 'followup_call', label: 'Call' },
  { value: 'followup_whatsapp', label: 'WhatsApp' },
  { value: 'followup_meeting', label: 'Meeting' },
  { value: 'site_visit', label: 'Site Visit' },
  { value: 'custom', label: 'Custom' },
];

// ── Section ──────────────────────────────────────────────

function TaskSection({
  title,
  tasks,
  variant = 'default',
  onComplete,
  onSkip,
  onReschedule,
  onArchive,
}: {
  title: string;
  tasks: TaskResponse[];
  variant?: 'default' | 'danger' | 'muted';
  onComplete: (task: TaskResponse) => void;
  onSkip: (task: TaskResponse) => void;
  onReschedule: (task: TaskResponse) => void;
  onArchive: (task: TaskResponse) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        {variant === 'danger' && <AlertTriangle className="text-brand-red-600 size-4" />}
        <h3
          className={cn(
            'text-sm font-semibold',
            variant === 'danger'
              ? 'text-brand-red-700'
              : variant === 'muted'
                ? 'text-neutral-500'
                : 'text-neutral-900',
          )}
        >
          {title}
          <span className="ml-1.5 text-xs font-normal text-neutral-400">({tasks.length})</span>
        </h3>
      </div>
      <div className="flex flex-col gap-2">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onComplete={() => onComplete(task)}
            onSkip={() => onSkip(task)}
            onReschedule={() => onReschedule(task)}
            onArchive={() => onArchive(task)}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────

type ViewMode = 'my-day' | 'all';
type FilterStatus = 'all' | TaskStatus;

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<ViewMode>('my-day');

  // Filters for "All Tasks"
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Drawers
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<TaskResponse | null>(null);
  const [skipTarget, setSkipTarget] = useState<TaskResponse | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<TaskResponse | null>(null);
  const [archivedOpen, setArchivedOpen] = useState(false);

  // ── Data ──────────────────────────────────────────────
  const { data: myDay, isLoading: myDayLoading } = useQuery({
    queryKey: ['my-day'],
    queryFn: () => tasksApi.myDay().then((res) => res.data),
    enabled: view === 'my-day',
  });

  const allTasksQueryKey = [
    'tasks',
    {
      status: filterStatus,
      type: filterType,
      assignee: filterAssignee,
      dateFrom,
      dateTo,
    },
  ] as const;

  const { data: allTasksPage, isLoading: allTasksLoading } = useQuery({
    queryKey: allTasksQueryKey,
    queryFn: () =>
      tasksApi
        .list({
          status: filterStatus === 'all' ? undefined : filterStatus,
          type: filterType === 'all' ? undefined : (filterType as TaskType),
          assignedUserId: filterAssignee === 'all' ? undefined : filterAssignee,
          dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
          dateTo: dateTo
            ? new Date(new Date(dateTo).setHours(23, 59, 59, 999)).toISOString()
            : undefined,
          archived: false,
          page: 0,
          size: 100,
        })
        .then((res) => res.data),
    enabled: view === 'all',
  });

  // Archived tasks — only fetched when the section is expanded.
  const { data: archivedTasksPage } = useQuery({
    queryKey: ['tasks-archived'],
    queryFn: () =>
      tasksApi.list({ archived: true, page: 0, size: 100 }).then((res) => res.data),
    enabled: archivedOpen,
  });
  const archivedTasks = archivedTasksPage?.content ?? [];

  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200, status: 'active' }],
    queryFn: () =>
      usersApi.list({ page: 0, size: 200, status: 'active' }).then((res) => res.data),
  });

  const allFiltered = allTasksPage?.content ?? [];
  const isLoading = view === 'my-day' ? myDayLoading : allTasksLoading;
  const overdueCount = myDay?.overdueCount ?? 0;
  const todayCount = myDay?.todayCount ?? 0;

  // ── Optimistic helpers ────────────────────────────────
  // Patches the My Day cache so the action feels instant.
  function patchMyDayRemove(taskId: string): MyDayResponse | undefined {
    const prev = queryClient.getQueryData<MyDayResponse>(['my-day']);
    if (!prev) return undefined;
    const next: MyDayResponse = {
      ...prev,
      overdue: prev.overdue.filter((t) => t.id !== taskId),
      now: prev.now.filter((t) => t.id !== taskId),
      later: prev.later.filter((t) => t.id !== taskId),
      overdueCount: prev.overdue.some((t) => t.id === taskId)
        ? Math.max(0, prev.overdueCount - 1)
        : prev.overdueCount,
      todayCount: Math.max(
        0,
        prev.todayCount -
          (prev.now.some((t) => t.id === taskId) || prev.later.some((t) => t.id === taskId)
            ? 1
            : 0),
      ),
    };
    queryClient.setQueryData(['my-day'], next);
    return prev;
  }

  // Patches All Tasks cache by mutating the matched task's status.
  function patchAllTasksStatus(
    taskId: string,
    newStatus: TaskStatus,
  ): PageResponse<TaskResponse> | undefined {
    const prev = queryClient.getQueryData<PageResponse<TaskResponse>>(allTasksQueryKey);
    if (!prev) return undefined;
    queryClient.setQueryData<PageResponse<TaskResponse>>(allTasksQueryKey, {
      ...prev,
      content: prev.content.map((t) =>
        t.id === taskId ? { ...t, status: newStatus } : t,
      ),
    });
    return prev;
  }

  // ── Mutations ─────────────────────────────────────────
  const skipMutation = useMutation({
    mutationFn: ({ taskId, reason }: { taskId: string; reason: string }) =>
      tasksApi.skip(taskId, { skipReason: reason }),
    onMutate: async ({ taskId }) => {
      await queryClient.cancelQueries({ queryKey: ['my-day'] });
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prevMyDay = patchMyDayRemove(taskId);
      const prevAll = patchAllTasksStatus(taskId, 'skipped');
      return { prevMyDay, prevAll };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.prevMyDay) queryClient.setQueryData(['my-day'], ctx.prevMyDay);
      if (ctx?.prevAll) queryClient.setQueryData(allTasksQueryKey, ctx.prevAll);
      toast.error(extractErrorMessage(error));
    },
    onSuccess: () => toast.success('Task skipped'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-day'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['overdue-count'] });
      setSkipTarget(null);
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ taskId, payload }: { taskId: string; payload: RescheduleTaskRequest }) =>
      tasksApi.reschedule(taskId, payload),
    onMutate: async ({ taskId }) => {
      // We move the task out of the visible bucket optimistically — refetch will reinsert.
      await queryClient.cancelQueries({ queryKey: ['my-day'] });
      const prevMyDay = patchMyDayRemove(taskId);
      return { prevMyDay };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.prevMyDay) queryClient.setQueryData(['my-day'], ctx.prevMyDay);
      toast.error(extractErrorMessage(error));
    },
    onSuccess: () => toast.success('Task rescheduled'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-day'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['overdue-count'] });
      setRescheduleTarget(null);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (task: TaskResponse) =>
      task.archivedAt ? tasksApi.unarchive(task.id) : tasksApi.archive(task.id),
    onMutate: async (task) => {
      if (task.archivedAt) return {};
      // Optimistic: remove from My Day + All Tasks straight away.
      await queryClient.cancelQueries({ queryKey: ['my-day'] });
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prevMyDay = patchMyDayRemove(task.id);
      const prevAll = queryClient.getQueryData<PageResponse<TaskResponse>>(allTasksQueryKey);
      if (prevAll) {
        queryClient.setQueryData<PageResponse<TaskResponse>>(allTasksQueryKey, {
          ...prevAll,
          content: prevAll.content.filter((t) => t.id !== task.id),
        });
      }
      return { prevMyDay, prevAll };
    },
    onError: (error, _task, ctx) => {
      if (ctx?.prevMyDay) queryClient.setQueryData(['my-day'], ctx.prevMyDay);
      if (ctx?.prevAll) queryClient.setQueryData(allTasksQueryKey, ctx.prevAll);
      toast.error(extractErrorMessage(error));
    },
    onSuccess: (_resp, task) => {
      toast.success(task.archivedAt ? 'Task restored' : 'Task archived');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-day'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-archived'] });
      queryClient.invalidateQueries({ queryKey: ['overdue-count'] });
    },
  });

  function clearFilters() {
    setFilterStatus('all');
    setFilterType('all');
    setFilterAssignee('all');
    setDateFrom('');
    setDateTo('');
  }

  const hasAnyFilter =
    filterStatus !== 'all' ||
    filterType !== 'all' ||
    filterAssignee !== 'all' ||
    !!dateFrom ||
    !!dateTo;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-neutral-900">Tasks</h1>
          <p className="mt-1 text-sm text-neutral-600">Follow-ups and task management</p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/* View Toggle */}
          <div className="flex gap-1 rounded-lg border border-neutral-200 bg-neutral-50 p-1">
            <button
              onClick={() => setView('my-day')}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-initial',
                view === 'my-day'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900',
              )}
            >
              My Day
            </button>
            <button
              onClick={() => setView('all')}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-initial',
                view === 'all'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900',
              )}
            >
              All Tasks
            </button>
          </div>

          <Button size="sm" onClick={() => setCreateDrawerOpen(true)} className="w-full sm:w-auto">
            <Plus className="mr-1 size-4" />
            Create Task
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="border-brand-red-200 bg-brand-red-50/50 rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="text-brand-red-600 size-4" />
            <p className="text-brand-red-600 text-xs font-medium tracking-wide uppercase">
              Overdue
            </p>
          </div>
          <p className="font-display text-brand-red-700 mt-1 text-2xl font-semibold tabular-nums">
            {overdueCount}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-neutral-500" />
            <p className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
              Due Today
            </p>
          </div>
          <p className="font-display mt-1 text-2xl font-semibold text-neutral-900 tabular-nums">
            {todayCount}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="text-success-600 size-4" />
            <p className="text-success-600 text-xs font-medium tracking-wide uppercase">
              Completed
            </p>
          </div>
          <p className="font-display text-success-600 mt-1 text-2xl font-semibold tabular-nums">
            {allTasksPage?.content?.filter((t) => t.status === 'done').length ?? '—'}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <SkipForward className="size-4 text-neutral-400" />
            <p className="text-xs font-medium tracking-wide text-neutral-500 uppercase">Skipped</p>
          </div>
          <p className="font-display mt-1 text-2xl font-semibold text-neutral-500 tabular-nums">
            {allTasksPage?.content?.filter((t) => t.status === 'skipped').length ?? '—'}
          </p>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-neutral-400" />
        </div>
      )}

      {/* My Day View */}
      {view === 'my-day' && !isLoading && myDay && (
        <div className="flex flex-col gap-6">
          <TaskSection
            title="Overdue"
            tasks={myDay.overdue}
            variant="danger"
            onComplete={setCompleteTarget}
            onSkip={setSkipTarget}
            onReschedule={setRescheduleTarget}
            onArchive={(t) => archiveMutation.mutate(t)}
          />
          <TaskSection
            title="Now — Next 2 Hours"
            tasks={myDay.now}
            onComplete={setCompleteTarget}
            onSkip={setSkipTarget}
            onReschedule={setRescheduleTarget}
            onArchive={(t) => archiveMutation.mutate(t)}
          />
          <TaskSection
            title="Today — Later"
            tasks={myDay.later}
            onComplete={setCompleteTarget}
            onSkip={setSkipTarget}
            onReschedule={setRescheduleTarget}
            onArchive={(t) => archiveMutation.mutate(t)}
          />
          {myDay.overdue.length === 0 && myDay.now.length === 0 && myDay.later.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
              <CheckCircle2 className="size-12" />
              <p className="mt-3 text-sm font-medium text-neutral-800">All caught up!</p>
              <p className="mt-1 text-xs">No tasks due today. Create one to get started.</p>
            </div>
          )}
        </div>
      )}

      {/* All Tasks View */}
      {view === 'all' && !isLoading && (
        <div className="flex flex-col gap-4">
          {/* Filters — 2-col on mobile, wrap row on desktop */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <Select
              value={filterStatus}
              onValueChange={(val) => setFilterStatus((val as FilterStatus) ?? 'all')}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="skipped">Skipped</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filterType}
              onValueChange={(val) => setFilterType(val ?? 'all')}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {TASK_TYPE_OPTIONS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterAssignee}
              onValueChange={(val) => setFilterAssignee(val ?? 'all')}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All Assignees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                {(usersPage?.content ?? []).map((u: UserResponse) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
              <Input
                type="date"
                className="h-9 w-full text-sm sm:w-36"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
              <span className="text-sm text-neutral-400">to</span>
              <Input
                type="date"
                className="h-9 w-full text-sm sm:w-36"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>

            <div className="col-span-2 flex items-center justify-between text-xs text-neutral-500 sm:col-span-1 sm:ml-auto">
              <span>{allFiltered.length} tasks</span>
              {hasAnyFilter && (
                <button
                  onClick={clearFilters}
                  className="text-brand-red-600 hover:text-brand-red-700 ml-3 text-xs font-medium"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Task List */}
          <div className="flex flex-col gap-2">
            {allFiltered.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onComplete={() => setCompleteTarget(task)}
                onSkip={() => setSkipTarget(task)}
                onReschedule={() => setRescheduleTarget(task)}
                onArchive={() => archiveMutation.mutate(task)}
              />
            ))}
            {allFiltered.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
                <ClipboardList className="size-12" />
                <p className="mt-3 text-sm font-medium text-neutral-800">No tasks found</p>
                <p className="mt-1 text-xs">
                  {hasAnyFilter ? 'Try adjusting your filters' : 'Create a task to get started'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Archived tasks — collapsible; fetch only fires on expand */}
      <ArchivedSection
        open={archivedOpen}
        onOpenChange={setArchivedOpen}
        items={archivedTasks}
        renderItem={(t) => (
          <>
            <p className="truncate text-sm font-medium text-neutral-900">{t.title}</p>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {t.leadName} · {t.leadDisplayId}
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              {TASK_TYPE_OPTIONS.find((o) => o.value === t.type)?.label ?? t.type}
            </p>
          </>
        )}
        onRestore={(t) => archiveMutation.mutate(t)}
      />

      {/* Drawers & Dialogs */}
      <CreateTaskDrawer
        open={createDrawerOpen}
        onOpenChange={setCreateDrawerOpen}
        onCreated={(task) => {
          // If the new task isn't due today, switch to All Tasks so the user can see it.
          const scheduledLocal = new Date(task.scheduledFor);
          const today = new Date();
          const sameDay =
            scheduledLocal.getFullYear() === today.getFullYear() &&
            scheduledLocal.getMonth() === today.getMonth() &&
            scheduledLocal.getDate() === today.getDate();
          if (!sameDay && view === 'my-day') {
            setView('all');
            toast.info('Task scheduled for a future day — switched to All Tasks view');
          }
        }}
      />

      {completeTarget && (
        <CompleteTaskDrawer
          open={!!completeTarget}
          onOpenChange={(open) => {
            if (!open) setCompleteTarget(null);
          }}
          taskId={completeTarget.id}
          taskTitle={completeTarget.title}
        />
      )}

      <SkipTaskDialog
        task={skipTarget}
        isPending={skipMutation.isPending}
        onClose={() => setSkipTarget(null)}
        onConfirm={(taskId, reason) => skipMutation.mutate({ taskId, reason })}
      />

      <RescheduleTaskDialog
        task={rescheduleTarget}
        isPending={rescheduleMutation.isPending}
        onClose={() => setRescheduleTarget(null)}
        onConfirm={(taskId, payload) => rescheduleMutation.mutate({ taskId, payload })}
      />
    </div>
  );
}
