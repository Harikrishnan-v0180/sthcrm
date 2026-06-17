'use client';

import Link from 'next/link';
import type { SiteVisitResponse } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { VISIT_STATUS_CONFIG, formatVisitTime } from './visit-config';
import { Calendar, Clock, User } from 'lucide-react';

interface VisitCardProps {
  visit: SiteVisitResponse;
}

export function VisitCard({ visit }: VisitCardProps) {
  const statusCfg = VISIT_STATUS_CONFIG[visit.status];

  return (
    <Link
      href={`/visits/${visit.id}`}
      className="block rounded-lg border border-neutral-200 bg-white p-3 transition-all duration-200 hover:bg-neutral-50 hover:shadow-sm hover:-translate-y-px"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-neutral-900">{visit.leadName}</p>
          <p className="text-xs text-neutral-500">{visit.projectName}</p>
        </div>
        <Badge variant="outline" className={statusCfg.className}>
          {statusCfg.label}
        </Badge>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
        <span className="flex items-center gap-1">
          <Calendar className="size-3" />
          {formatVisitTime(visit.scheduledAt)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="size-3" />
          {visit.durationMinutes}m
        </span>
        <span className="flex items-center gap-1">
          <User className="size-3" />
          {visit.executiveName}
        </span>
      </div>
    </Link>
  );
}
