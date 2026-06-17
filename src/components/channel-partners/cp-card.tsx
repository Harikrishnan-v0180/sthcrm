'use client';

import { useRouter } from 'next/navigation';
import { Archive, Building2, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChannelPartnerResponse } from '@/lib/api/types';
import { CP_STATUS_CONFIG } from './cp-config';

interface CPCardProps {
  cp: ChannelPartnerResponse;
  onArchive?: (cp: ChannelPartnerResponse) => void;
}

export function CPCard({ cp, onArchive }: CPCardProps) {
  const router = useRouter();
  const statusConfig = CP_STATUS_CONFIG[cp.status];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => router.push(`/channel-partners/${cp.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          router.push(`/channel-partners/${cp.id}`);
        }
      }}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 transition-colors hover:border-neutral-300"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
        <Building2 className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-neutral-900">{cp.name}</p>
            {cp.companyName && (
              <p className="mt-0.5 truncate text-xs text-neutral-500">{cp.companyName}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span
              className={cn(
                'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase',
                statusConfig.className,
              )}
            >
              {statusConfig.label}
            </span>
            {onArchive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onArchive(cp);
                }}
                aria-label="Archive partner"
                title="Archive partner"
                className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <Archive className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
          <span className="flex items-center gap-1">
            <Phone className="size-3" />
            {cp.phone}
          </span>
          {cp.city && (
            <>
              <span>&middot;</span>
              <span>
                {cp.city}
                {cp.state ? `, ${cp.state}` : ''}
              </span>
            </>
          )}
          {cp.reraRegistration && (
            <>
              <span>&middot;</span>
              <span>RERA: {cp.reraRegistration}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
