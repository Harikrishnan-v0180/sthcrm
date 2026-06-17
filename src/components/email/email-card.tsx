'use client';

import { Mail, Eye, MousePointer, AlertCircle, Clock, Check, CheckCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { EmailResponse, EmailStatus } from '@/lib/api/types';

const STATUS_CONFIG: Record<EmailStatus, { label: string; color: string; icon: typeof Check }> = {
  queued: { label: 'Queued', color: 'bg-neutral-100 text-neutral-600', icon: Clock },
  sent: { label: 'Sent', color: 'bg-blue-50 text-blue-600', icon: Check },
  delivered: { label: 'Delivered', color: 'bg-green-50 text-green-600', icon: CheckCheck },
  opened: { label: 'Opened', color: 'bg-indigo-50 text-indigo-600', icon: Eye },
  clicked: { label: 'Clicked', color: 'bg-purple-50 text-purple-600', icon: MousePointer },
  bounced: { label: 'Bounced', color: 'bg-red-50 text-red-600', icon: AlertCircle },
  failed: { label: 'Failed', color: 'bg-red-50 text-red-600', icon: AlertCircle },
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function EmailCard({ email }: { email: EmailResponse }) {
  const config = STATUS_CONFIG[email.status];
  const StatusIcon = config.icon;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Mail className="size-4 text-neutral-400 shrink-0" />
          <h4 className="text-sm font-medium truncate">{email.subject}</h4>
        </div>
        <Badge variant="secondary" className={`shrink-0 text-xs ${config.color}`}>
          <StatusIcon className="mr-1 size-3" />
          {config.label}
        </Badge>
      </div>

      <div className="flex items-center gap-4 text-xs text-neutral-500">
        <span>To: {email.toEmail}</span>
        <span>{formatDateTime(email.sentAt ?? email.createdAt)}</span>
      </div>

      {(email.openCount > 0 || email.clickCount > 0) && (
        <div className="flex items-center gap-4 text-xs text-neutral-500">
          {email.openCount > 0 && (
            <span className="flex items-center gap-1">
              <Eye className="size-3" />
              {email.openCount} {email.openCount === 1 ? 'open' : 'opens'}
            </span>
          )}
          {email.clickCount > 0 && (
            <span className="flex items-center gap-1">
              <MousePointer className="size-3" />
              {email.clickCount} {email.clickCount === 1 ? 'click' : 'clicks'}
            </span>
          )}
        </div>
      )}

      {email.status === 'failed' && email.failedReason && (
        <p className="text-xs text-red-500">Failed: {email.failedReason}</p>
      )}

      {email.status === 'bounced' && (
        <p className="text-xs text-red-500">Email bounced</p>
      )}
    </div>
  );
}
