'use client';

import { Check, CheckCheck, Clock, AlertCircle, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { WhatsAppMessageResponse, WhatsAppMessageStatus } from '@/lib/api/types';

const STATUS_ICON: Record<WhatsAppMessageStatus, typeof Check> = {
  queued: Clock,
  sent: Check,
  delivered: CheckCheck,
  read: CheckCheck,
  failed: AlertCircle,
};

const STATUS_CLASS: Record<WhatsAppMessageStatus, string> = {
  queued: 'text-neutral-400',
  sent: 'text-neutral-400',
  delivered: 'text-neutral-500',
  read: 'text-blue-500',
  failed: 'text-red-500',
};

function formatTime(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function MessageBubble({
  message,
  onUseSuggestion,
}: {
  message: WhatsAppMessageResponse;
  onUseSuggestion?: (text: string) => void;
}) {
  const isOutbound = message.direction === 'outbound';
  const StatusIcon = STATUS_ICON[message.status];
  const showSuggestion = !isOutbound && message.suggestedReply;

  return (
    <div className={`flex flex-col gap-1 ${isOutbound ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[75%] rounded-xl px-3 py-2 ${
          isOutbound
            ? 'rounded-br-sm bg-blue-500 text-white'
            : 'rounded-bl-sm bg-neutral-100 text-neutral-900'
        }`}
      >
        {message.messageType === 'template' && message.templateName && (
          <Badge
            variant="outline"
            className={`mb-1 text-[10px] ${
              isOutbound
                ? 'border-blue-300 text-blue-100'
                : 'border-neutral-300 text-neutral-500'
            }`}
          >
            Template: {message.templateName}
          </Badge>
        )}

        {!isOutbound && message.intent && (
          <Badge className="mb-1 bg-purple-100 text-[10px] text-purple-700 hover:bg-purple-100">
            {message.intent}
          </Badge>
        )}

        <p className="text-sm whitespace-pre-wrap">{message.content || '(no content)'}</p>

        <div
          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
            isOutbound ? 'text-blue-100' : 'text-neutral-400'
          }`}
        >
          <span>{formatTime(message.sentAt ?? message.createdAt)}</span>
          {isOutbound && (
            <StatusIcon className={`size-3 ${isOutbound ? '' : STATUS_CLASS[message.status]}`} />
          )}
        </div>

        {message.status === 'failed' && message.failedReason && (
          <p
            className={`mt-1 text-[10px] ${
              isOutbound ? 'text-red-200' : 'text-red-500'
            }`}
          >
            Failed: {message.failedReason}
          </p>
        )}
      </div>

      {showSuggestion && (
        <div className="ml-1 flex max-w-[75%] items-start gap-2 rounded-lg border border-purple-200 bg-purple-50/60 px-2 py-1.5">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-purple-600" />
          <div className="flex-1 text-[11px] text-neutral-700">
            <span className="font-medium text-purple-700">AI suggested reply: </span>
            {message.suggestedReply}
            {onUseSuggestion && (
              <button
                type="button"
                className="ml-2 font-medium text-purple-700 underline-offset-2 hover:underline"
                onClick={() => onUseSuggestion(message.suggestedReply!)}
              >
                Use
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
