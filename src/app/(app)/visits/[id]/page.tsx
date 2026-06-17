'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Calendar, Clock, MapPin, Star, User, Users } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { visitsApi } from '@/lib/api/client';
import type { SiteVisitResponse, ProblemDetail } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  VISIT_STATUS_CONFIG,
  VISIT_OUTCOME_CONFIG,
  formatVisitTime,
} from '@/components/visits/visit-config';
import { CompleteVisitDrawer } from '@/components/visits/complete-visit-drawer';
import { RescheduleVisitDialog } from '@/components/visits/reschedule-visit-dialog';
import { AxiosError } from 'axios';

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function VisitDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const visitId = params.id as string;
  const [completeOpen, setCompleteOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  const { data: visit, isLoading } = useQuery({
    queryKey: ['visit', visitId],
    queryFn: () => visitsApi.get(visitId).then((res) => res.data),
  });

  const noShowMutation = useMutation({
    mutationFn: () => visitsApi.markNoShow(visitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
      queryClient.invalidateQueries({ queryKey: ['visits'] });
      toast.success('Marked as no-show');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <p className="text-sm text-neutral-600">Visit not found.</p>
      </div>
    );
  }

  const statusCfg = VISIT_STATUS_CONFIG[visit.status];
  const outcomeCfg = visit.outcome ? VISIT_OUTCOME_CONFIG[visit.outcome] : null;
  const canComplete = visit.status === 'scheduled' || visit.status === 'confirmed';
  const canNoShow = visit.status === 'scheduled' || visit.status === 'confirmed';
  const canReschedule = visit.status === 'scheduled' || visit.status === 'confirmed';

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Site Visits', href: '/visits' },
          { label: `${visit.leadName} · ${visit.projectName}` },
        ]}
      />

      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-neutral-900">
            Visit: {visit.leadName}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">{visit.projectName}</p>
        </div>
        <Badge variant="outline" className={`text-sm ${statusCfg.className}`}>
          {statusCfg.label}
        </Badge>
      </div>

      {/* Actions */}
      {(canComplete || canNoShow || canReschedule) && (
        <div className="flex flex-wrap gap-2">
          {canComplete && (
            <Button size="sm" onClick={() => setCompleteOpen(true)}>
              Complete Visit
            </Button>
          )}
          {canNoShow && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => noShowMutation.mutate()}
              disabled={noShowMutation.isPending}
            >
              Mark No-Show
            </Button>
          )}
          {canReschedule && (
            <Button size="sm" variant="secondary" onClick={() => setRescheduleOpen(true)}>
              Reschedule
            </Button>
          )}
        </div>
      )}

      {/* Info Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <InfoCard
          icon={<Calendar className="size-4 text-neutral-500" />}
          label="Scheduled"
          value={formatVisitTime(visit.scheduledAt)}
        />
        <InfoCard
          icon={<Clock className="size-4 text-neutral-500" />}
          label="Duration"
          value={`${visit.durationMinutes} minutes`}
        />
        <InfoCard
          icon={<User className="size-4 text-neutral-500" />}
          label="Executive"
          value={visit.executiveName}
        />
        <InfoCard
          icon={<Users className="size-4 text-neutral-500" />}
          label="Attendees Expected"
          value={visit.attendeesExpected?.toString() ?? '\u2014'}
        />
        {visit.transportRequired && (
          <InfoCard
            icon={<MapPin className="size-4 text-neutral-500" />}
            label="Pickup Location"
            value={visit.pickupLocation ?? 'Transport required'}
          />
        )}
        {visit.internalNotes && (
          <div className="col-span-full rounded-lg border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500 uppercase">Internal Notes</p>
            <p className="mt-1 text-sm text-neutral-700">{visit.internalNotes}</p>
          </div>
        )}
      </div>

      {/* Completed info */}
      {visit.status === 'done' && (
        <div className="space-y-4">
          <h2 className="text-lg font-medium text-neutral-900">Visit Outcome</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {outcomeCfg && (
              <div className="rounded-lg border border-neutral-200 bg-white p-4">
                <p className="text-xs font-medium text-neutral-500 uppercase">Outcome</p>
                <Badge variant="outline" className={`mt-1 ${outcomeCfg.className}`}>
                  {outcomeCfg.label}
                </Badge>
              </div>
            )}
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <p className="text-xs font-medium text-neutral-500 uppercase">Attendees Actual</p>
              <p className="mt-1 text-sm font-medium text-neutral-900">
                {visit.attendeesActual ?? '\u2014'}
              </p>
            </div>
            {visit.customerRating && (
              <div className="rounded-lg border border-neutral-200 bg-white p-4">
                <p className="text-xs font-medium text-neutral-500 uppercase">Customer Rating</p>
                <div className="mt-1 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`size-4 ${
                        s <= visit.customerRating!
                          ? 'fill-brand-yellow-400 text-brand-yellow-400'
                          : 'text-neutral-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
            {visit.customerFeedbackText && (
              <div className="col-span-full rounded-lg border border-neutral-200 bg-white p-4">
                <p className="text-xs font-medium text-neutral-500 uppercase">Customer Feedback</p>
                <p className="mt-1 text-sm text-neutral-700">{visit.customerFeedbackText}</p>
              </div>
            )}
            {visit.nextAction && (
              <InfoCard
                icon={<Calendar className="size-4 text-neutral-500" />}
                label="Next Action"
                value={`${visit.nextAction}${visit.nextActionDate ? ` (by ${visit.nextActionDate})` : ''}`}
              />
            )}
          </div>
        </div>
      )}

      <CompleteVisitDrawer open={completeOpen} onOpenChange={setCompleteOpen} visitId={visitId} />
      <RescheduleVisitDialog
        open={rescheduleOpen}
        onOpenChange={setRescheduleOpen}
        visitId={visitId}
        currentScheduledAt={visit.scheduledAt}
        onRescheduled={(newVisitId) => router.push(`/visits/${newVisitId}`)}
      />
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="flex items-center gap-2">
        {icon}
        <p className="text-xs font-medium text-neutral-500 uppercase">{label}</p>
      </div>
      <p className="mt-1 text-sm font-medium text-neutral-900">{value}</p>
    </div>
  );
}
