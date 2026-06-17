'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Play,
  ChevronDown,
  ChevronUp,
  Brain,
  Loader2,
  Target,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { callAiApi } from '@/lib/api/client';
import type {
  CallLogResponse,
  CallDirection,
  CallStatus,
  TranscriptionStatus,
  CallDisposition,
} from '@/lib/api/types';

const DIRECTION_CONFIG: Record<CallDirection, { icon: typeof PhoneOutgoing; label: string; className: string }> = {
  outbound: { icon: PhoneOutgoing, label: 'Outbound', className: 'text-blue-600' },
  inbound: { icon: PhoneIncoming, label: 'Inbound', className: 'text-green-600' },
  missed: { icon: PhoneMissed, label: 'Missed', className: 'text-red-600' },
};

const STATUS_CONFIG: Record<CallStatus, { label: string; className: string }> = {
  initiated: { label: 'Initiated', className: 'border-neutral-300 bg-neutral-50 text-neutral-600' },
  ringing: { label: 'Ringing', className: 'border-amber-300 bg-amber-50 text-amber-700' },
  connected: { label: 'Connected', className: 'border-green-300 bg-green-50 text-green-700' },
  not_connected: { label: 'Not Connected', className: 'border-red-300 bg-red-50 text-red-700' },
  busy: { label: 'Busy', className: 'border-orange-300 bg-orange-50 text-orange-700' },
  no_answer: { label: 'No Answer', className: 'border-neutral-300 bg-neutral-50 text-neutral-600' },
  failed: { label: 'Failed', className: 'border-red-300 bg-red-50 text-red-700' },
  completed: { label: 'Completed', className: 'border-emerald-300 bg-emerald-50 text-emerald-700' },
};

const DISPOSITION_LABELS: Record<string, string> = {
  connected: 'Connected',
  not_connected: 'Not Connected',
  wrong_number: 'Wrong Number',
  busy: 'Busy',
  not_interested: 'Not Interested',
};

const TRANSCRIPTION_STATUS_CONFIG: Record<TranscriptionStatus, { label: string; icon?: typeof Loader2 } | null> = {
  none: null,
  pending: { label: 'Transcribing...', icon: Loader2 },
  processing: { label: 'Analyzing...', icon: Loader2 },
  completed: null,
  failed: { label: 'Transcription Failed', icon: AlertTriangle },
};

const INTENT_LABELS: Record<string, string> = {
  buying: 'Buying',
  exploring: 'Exploring',
  comparing: 'Comparing',
  investment: 'Investment',
  renting: 'Renting',
  refinancing: 'Refinancing',
  not_interested: 'Not Interested',
  unclear: 'Unclear',
};

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === 0) return '--';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatTime(iso: string | null): string {
  if (!iso) return '--';
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

function QualityBadge({ score }: { score: number }) {
  let className = 'border-red-300 bg-red-50 text-red-700';
  if (score >= 70) className = 'border-emerald-300 bg-emerald-50 text-emerald-700';
  else if (score >= 50) className = 'border-amber-300 bg-amber-50 text-amber-700';

  return (
    <Badge variant="outline" className={className}>
      <Brain className="mr-1 size-3" />
      {score}/100
    </Badge>
  );
}

export function CallCard({
  call,
  onSetDisposition,
}: {
  call: CallLogResponse;
  onSetDisposition?: (call: CallLogResponse, suggestedDisposition?: CallDisposition) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const dirCfg = DIRECTION_CONFIG[call.direction];
  const statusCfg = STATUS_CONFIG[call.status];
  const DirIcon = dirCfg.icon;
  const transcriptionCfg = TRANSCRIPTION_STATUS_CONFIG[call.transcriptionStatus];

  const showDispositionBtn =
    !call.disposition && (call.status === 'completed' || call.status === 'connected');

  const canExpand = call.transcriptionStatus === 'completed';

  const transcriptQuery = useQuery({
    queryKey: ['call-transcript', call.id],
    queryFn: () => callAiApi.getTranscript(call.id).then((r) => r.data),
    enabled: expanded && canExpand,
  });

  const analysisQuery = useQuery({
    queryKey: ['call-analysis', call.id],
    queryFn: () => callAiApi.getAnalysis(call.id).then((r) => r.data),
    enabled: expanded && canExpand,
  });

  const analysis = analysisQuery.data;

  return (
    <Card size="sm">
      <CardContent>
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <DirIcon className={`mt-0.5 size-5 ${dirCfg.className}`} />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-neutral-900">
                  {call.customerPhone}
                </span>
                <Badge variant="outline" className={statusCfg.className}>
                  {statusCfg.label}
                </Badge>
                {call.disposition && (
                  <Badge variant="outline" className="border-neutral-300 bg-neutral-50 text-neutral-600">
                    {DISPOSITION_LABELS[call.disposition] ?? call.disposition}
                  </Badge>
                )}
                {analysis?.qualityScore != null && (
                  <QualityBadge score={analysis.qualityScore} />
                )}
                {transcriptionCfg && (
                  <span className="flex items-center gap-1 text-xs text-neutral-500">
                    {transcriptionCfg.icon && (
                      <transcriptionCfg.icon className={`size-3 ${transcriptionCfg.icon === Loader2 ? 'animate-spin' : ''}`} />
                    )}
                    {transcriptionCfg.label}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                <span>{formatTime(call.initiatedAt ?? call.createdAt)}</span>
                <span>Duration: {formatDuration(call.durationSeconds)}</span>
                {call.executiveName && <span>by {call.executiveName}</span>}
              </div>
              {call.dispositionNotes && (
                <p className="text-xs text-neutral-600">{call.dispositionNotes}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {call.recordingStatus === 'available' && call.recordingUrl && (
              <Button
                variant="ghost"
                size="sm"
                className="size-8 p-0"
                onClick={() => window.open(call.recordingUrl!, '_blank')}
              >
                <Play className="size-4" />
              </Button>
            )}
            {canExpand && (
              <Button
                variant="ghost"
                size="sm"
                className="size-8 p-0"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </Button>
            )}
            {showDispositionBtn && onSetDisposition && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSetDisposition(call)}
              >
                Set Disposition
              </Button>
            )}
          </div>
        </div>

        {expanded && canExpand && (
          <div className="mt-4 space-y-4 border-t pt-4">
            {(analysisQuery.isLoading || transcriptQuery.isLoading) && (
              <div className="flex items-center gap-2 text-sm text-neutral-500">
                <Loader2 className="size-4 animate-spin" />
                Loading AI insights...
              </div>
            )}

            {analysis && (
              <div className="space-y-3">
                {/* Summary — render as bullets if it contains newlines, else
                    fall back to a paragraph for older analyses. */}
                <div>
                  <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-neutral-500">
                    <Sparkles className="size-3" />
                    AI Summary
                  </h4>
                  {(() => {
                    const text = analysis.summaryText ?? '';
                    const bullets = text
                      .split(/\r?\n/)
                      .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
                      .filter(Boolean);
                    return bullets.length > 1 ? (
                      <ul className="space-y-1 text-sm text-neutral-700">
                        {bullets.map((b, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-brand-red-600 shrink-0">•</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-neutral-700">{text}</p>
                    );
                  })()}
                </div>

                {/* Intent + Suggested Disposition */}
                <div className="flex flex-wrap gap-2">
                  {analysis.customerIntent && (
                    <Badge variant="outline" className="border-indigo-300 bg-indigo-50 text-indigo-700">
                      <Target className="mr-1 size-3" />
                      {INTENT_LABELS[analysis.customerIntent] ?? analysis.customerIntent}
                    </Badge>
                  )}
                  {analysis.suggestedDisposition && !call.disposition && onSetDisposition && (
                    <button
                      type="button"
                      onClick={() =>
                        onSetDisposition(call, analysis.suggestedDisposition as CallDisposition)
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                    >
                      <Sparkles className="size-3" />
                      Suggested: {DISPOSITION_LABELS[analysis.suggestedDisposition] ?? analysis.suggestedDisposition}
                    </button>
                  )}
                </div>

                {/* Key Objections */}
                {analysis.keyObjections.length > 0 && (
                  <div>
                    <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-neutral-500">
                      <AlertTriangle className="size-3" />
                      Key Objections
                    </h4>
                    <ul className="list-inside list-disc space-y-0.5 text-sm text-neutral-700">
                      {analysis.keyObjections.map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Next Steps */}
                {analysis.agreedNextSteps.length > 0 && (
                  <div>
                    <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-neutral-500">
                      <CheckCircle2 className="size-3" />
                      Next Steps
                    </h4>
                    <ul className="list-inside list-disc space-y-0.5 text-sm text-neutral-700">
                      {analysis.agreedNextSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Suggested Next Action */}
                {analysis.suggestedNextAction && (
                  <p className="text-xs text-neutral-500">
                    <span className="font-medium">Suggested next action:</span> {analysis.suggestedNextAction}
                  </p>
                )}
              </div>
            )}

            {/* Collapsible Transcript */}
            {transcriptQuery.data && (
              <details className="group">
                <summary className="cursor-pointer text-xs font-semibold uppercase text-neutral-500 hover:text-neutral-700">
                  Full Transcript
                </summary>
                <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-md bg-neutral-50 p-3 text-xs text-neutral-700">
                  {transcriptQuery.data.transcriptText}
                </pre>
              </details>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
