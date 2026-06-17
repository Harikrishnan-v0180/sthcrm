'use client';

import { useState, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AxiosError } from 'axios';
import { visitsApi, projectsApi, usersApi } from '@/lib/api/client';
import type {
  ProblemDetail,
  ProjectResponse,
  UserResponse,
  SiteVisitResponse,
  VisitStatus,
} from '@/lib/api/types';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Archive, ChevronLeft, ChevronRight, Plus, CheckCircle2 } from 'lucide-react';
import {
  VISIT_STATUS_CONFIG,
  VISIT_OUTCOME_CONFIG,
  formatVisitTime,
} from '@/components/visits/visit-config';
import { ArchivedSection } from '@/components/shared/archived-section';
import { ScheduleVisitDrawer } from '@/components/visits/schedule-visit-drawer';
import { CompleteVisitDrawer } from '@/components/visits/complete-visit-drawer';
import Link from 'next/link';

function getWeekDates(baseDate: Date): { start: Date; end: Date; days: Date[] } {
  const d = new Date(baseDate);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(d.setDate(diff));
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    days.push(day);
  }
  return { start, end, days };
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 8 AM to 7 PM

export default function VisitsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [projectFilter, setProjectFilter] = useState('');
  const [executiveFilter, setExecutiveFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [completeVisitId, setCompleteVisitId] = useState<string | null>(null);

  const baseDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const { start, end, days } = useMemo(() => getWeekDates(baseDate), [baseDate]);

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  const { data: usersPage } = useQuery({
    queryKey: ['users', { page: 0, size: 200 }],
    queryFn: () => usersApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  const projects = projectsPage?.content ?? [];
  const users = usersPage?.content ?? [];

  const { data: calendarVisits = [] } = useQuery({
    queryKey: ['visits-calendar', start.toISOString(), end.toISOString()],
    queryFn: () =>
      visitsApi.calendar(start.toISOString(), end.toISOString()).then((res) => res.data),
  });

  const { data: listData } = useQuery({
    queryKey: ['visits-list', projectFilter, executiveFilter, statusFilter],
    queryFn: () =>
      visitsApi
        .list({
          projectId: projectFilter || undefined,
          executiveId: executiveFilter || undefined,
          status: (statusFilter as VisitStatus) || undefined,
          archived: false,
          page: 0,
          size: 50,
        })
        .then((res) => res.data),
  });

  const listVisits = listData?.content ?? [];

  const { data: archivedData } = useQuery({
    queryKey: ['visits-archived'],
    queryFn: () =>
      visitsApi.list({ archived: true, page: 0, size: 100 }).then((res) => res.data),
    enabled: archivedOpen,
  });
  const archivedVisits = archivedData?.content ?? [];

  const archiveMutation = useMutation({
    mutationFn: (v: SiteVisitResponse) =>
      v.archivedAt ? visitsApi.unarchive(v.id) : visitsApi.archive(v.id),
    onSuccess: (_resp, v) => {
      queryClient.invalidateQueries({ queryKey: ['visits-list'] });
      queryClient.invalidateQueries({ queryKey: ['visits-archived'] });
      queryClient.invalidateQueries({ queryKey: ['visits-calendar'] });
      toast.success(v.archivedAt ? 'Visit restored' : 'Visit archived');
    },
    onError: (error) => {
      const axiosError = error as AxiosError<ProblemDetail>;
      toast.error(axiosError.response?.data?.detail ?? 'Failed to archive visit');
    },
  });

  function getVisitsForSlot(day: Date, hour: number): SiteVisitResponse[] {
    return calendarVisits.filter((v) => {
      const d = new Date(v.scheduledAt);
      return (
        d.getDate() === day.getDate() &&
        d.getMonth() === day.getMonth() &&
        d.getFullYear() === day.getFullYear() &&
        d.getHours() === hour
      );
    });
  }

  function getCalendarStatusColor(status: SiteVisitResponse['status']): string {
    switch (status) {
      case 'confirmed':
        return 'border-l-brand-red-500 bg-brand-red-50';
      case 'scheduled':
        return 'border-l-brand-yellow-500 bg-brand-yellow-50';
      case 'done':
        return 'border-l-success-500 bg-success-50';
      default:
        return 'border-l-neutral-400 bg-neutral-50';
    }
  }

  const weekLabel = `${start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} \u2013 ${end.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">Site Visits</h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">Schedule and track site visits</p>
        </div>
        <Button onClick={() => setScheduleOpen(true)} className="self-start sm:self-auto">
          <Plus className="mr-2 size-4" />
          Schedule Visit
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={projectFilter}
          onValueChange={(val) => setProjectFilter(!val || val === 'all' ? '' : val)}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects.map((p: ProjectResponse) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={executiveFilter}
          onValueChange={(val) => setExecutiveFilter(!val || val === 'all' ? '' : val)}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Executives" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Executives</SelectItem>
            {users.map((u: UserResponse) => (
              <SelectItem key={u.id} value={u.id}>
                {u.fullName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(val) => setStatusFilter(!val || val === 'all' ? '' : val)}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(VISIT_STATUS_CONFIG).map(([key, cfg]) => (
              <SelectItem key={key} value={key}>
                {cfg.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(projectFilter || executiveFilter || statusFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setProjectFilter('');
              setExecutiveFilter('');
              setStatusFilter('');
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <Tabs defaultValue="calendar">
        <TabsList>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="list">List</TabsTrigger>
        </TabsList>

        <TabsContent value="calendar">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={() => setWeekOffset((p) => p - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <h3 className="text-sm font-medium text-neutral-700">{weekLabel}</h3>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWeekOffset(0)}
                  className="text-xs"
                >
                  Today
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setWeekOffset((p) => p + 1)}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
              <div className="grid min-w-[800px] grid-cols-[60px_repeat(7,1fr)]">
                {/* Header */}
                <div className="border-b border-neutral-200 p-2" />
                {days.map((day) => {
                  const isToday = day.toDateString() === new Date().toDateString();
                  return (
                    <div
                      key={day.toISOString()}
                      className={`border-b border-l border-neutral-200 p-2 text-center text-xs font-medium ${
                        isToday ? 'bg-brand-red-50 text-brand-red-700' : 'text-neutral-600'
                      }`}
                    >
                      <div>{day.toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                      <div className="text-base font-semibold">{day.getDate()}</div>
                    </div>
                  );
                })}

                {/* Time slots */}
                {HOURS.map((hour) => (
                  <div key={hour} className="contents">
                    <div className="border-b border-neutral-100 p-1 text-right text-[10px] text-neutral-400">
                      {hour > 12 ? hour - 12 : hour} {hour >= 12 ? 'PM' : 'AM'}
                    </div>
                    {days.map((day) => {
                      const slotVisits = getVisitsForSlot(day, hour);
                      return (
                        <div
                          key={`${day.toISOString()}-${hour}`}
                          className="min-h-[48px] border-b border-l border-neutral-100 p-0.5"
                        >
                          {slotVisits.map((v) => (
                            <Link
                              key={v.id}
                              href={`/visits/${v.id}`}
                              className={`mb-0.5 block truncate rounded border-l-2 px-1.5 py-0.5 text-[10px] leading-tight transition-opacity hover:opacity-80 ${getCalendarStatusColor(v.status)}`}
                            >
                              <span className="font-medium">{v.leadName}</span>
                              <br />
                              <span className="text-neutral-500">{v.executiveName}</span>
                            </Link>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="list">
          {listVisits.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
              <p className="text-sm text-neutral-600">No visits found.</p>
            </div>
          ) : (
            <div className="rounded-lg border border-neutral-200 bg-white">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50">
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Lead
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Project
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Date/Time
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Executive
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Status
                    </TableHead>
                    <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                      Outcome
                    </TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listVisits.map((v: SiteVisitResponse) => {
                    const statusCfg = VISIT_STATUS_CONFIG[v.status];
                    const outcomeCfg = v.outcome ? VISIT_OUTCOME_CONFIG[v.outcome] : null;
                    return (
                      <TableRow key={v.id} className="border-b border-neutral-100">
                        <TableCell className="py-3">
                          <Link
                            href={`/visits/${v.id}`}
                            className="font-medium text-neutral-900 hover:underline"
                          >
                            {v.leadName}
                          </Link>
                          <p className="text-xs text-neutral-500">{v.leadDisplayId}</p>
                        </TableCell>
                        <TableCell className="py-3 text-neutral-700">{v.projectName}</TableCell>
                        <TableCell className="py-3 text-neutral-700">
                          {formatVisitTime(v.scheduledAt)}
                        </TableCell>
                        <TableCell className="py-3 text-neutral-700">
                          {v.executiveName}
                          {v.assistingUserIds && v.assistingUserIds.length > 0 && (
                            <span className="ml-1 text-xs text-neutral-500">
                              +{v.assistingUserIds.length}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge variant="outline" className={statusCfg.className}>
                            {statusCfg.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          {outcomeCfg ? (
                            <Badge variant="outline" className={outcomeCfg.className}>
                              {outcomeCfg.label}
                            </Badge>
                          ) : (
                            <span className="text-xs text-neutral-400">{'\u2014'}</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-1">
                            {v.status !== 'done' && v.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => setCompleteVisitId(v.id)}
                                aria-label="Mark visit done and set outcome"
                                title="Mark done & set outcome"
                                className="hover:bg-brand-yellow-50 hover:text-brand-yellow-700 rounded-md p-1 text-neutral-500 transition-colors"
                              >
                                <CheckCircle2 className="size-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => archiveMutation.mutate(v)}
                              aria-label="Archive visit"
                              title="Archive visit"
                              className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                            >
                              <Archive className="size-3.5" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Archived visits — controlled so the fetch only fires on expand */}
      <ArchivedSection
        open={archivedOpen}
        onOpenChange={setArchivedOpen}
        items={archivedVisits}
        renderItem={(v) => (
          <>
            <p className="truncate text-sm font-medium text-neutral-900">{v.leadName}</p>
            <p className="mt-0.5 truncate text-xs text-neutral-500">{v.projectName}</p>
            <p className="mt-1 text-xs text-neutral-400">{formatVisitTime(v.scheduledAt)}</p>
          </>
        )}
        onItemClick={(v) => router.push(`/visits/${v.id}`)}
        onRestore={(v) => archiveMutation.mutate(v)}
      />

      <ScheduleVisitDrawer open={scheduleOpen} onOpenChange={setScheduleOpen} />

      {completeVisitId && (
        <CompleteVisitDrawer
          open={Boolean(completeVisitId)}
          onOpenChange={(open) => {
            if (!open) setCompleteVisitId(null);
          }}
          visitId={completeVisitId}
        />
      )}
    </div>
  );
}
