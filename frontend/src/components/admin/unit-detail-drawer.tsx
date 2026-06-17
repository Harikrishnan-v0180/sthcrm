'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, History, Loader2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { unitsApi } from '@/lib/api/client';
import type { UnitResponse, UnitStatus, ProblemDetail } from '@/lib/api/types';
import { AxiosError } from 'axios';

const UNIT_STATUS_CONFIG: Record<UnitStatus, { label: string; className: string }> = {
  available: { label: 'Available', className: 'bg-white text-neutral-700 border-neutral-300' },
  held: { label: 'Held', className: 'bg-brand-yellow-50 text-brand-yellow-700' },
  booked: { label: 'Booked', className: 'bg-success-50 text-success-700' },
  blocked: { label: 'Blocked', className: 'bg-neutral-100 text-neutral-600' },
  registered: { label: 'Registered', className: 'bg-success-50 text-success-700' },
  cancelled: { label: 'Cancelled', className: 'bg-brand-red-50 text-brand-red-700' },
};

const STATUS_TRANSITIONS: Record<UnitStatus, UnitStatus[]> = {
  available: ['blocked', 'held', 'booked'],
  held: ['available', 'booked'],
  blocked: ['available'],
  booked: ['registered', 'cancelled'],
  registered: [],
  cancelled: ['available'],
};

function formatPrice(paise: number | null): string {
  if (paise === null) return '—';
  const rupees = paise / 100;
  if (rupees >= 10000000) return `₹${(rupees / 10000000).toFixed(2)} Cr`;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(2)} L`;
  return `₹${rupees.toLocaleString('en-IN')}`;
}

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

interface UnitDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit: UnitResponse | null;
  projectId: string;
}

export function UnitDetailDrawer({ open, onOpenChange, unit, projectId }: UnitDetailDrawerProps) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [newStatus, setNewStatus] = useState<string>('');
  const [reason, setReason] = useState('');

  // Pull the unit's audit timeline on open so we can render history below.
  const { data: history = [] } = useQuery({
    queryKey: ['unit-history', unit?.id],
    queryFn: () => unitsApi.history(unit!.id).then((r) => r.data),
    enabled: open && Boolean(unit?.id),
  });

  const changeStatusMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: UnitStatus; reason?: string }) =>
      unitsApi.changeStatus(id, { status, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['units', projectId] });
      queryClient.invalidateQueries({ queryKey: ['inventory-summary', projectId] });
      toast.success('Unit status updated');
      setNewStatus('');
      setReason('');
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const releaseMutation = useMutation({
    mutationFn: (id: string) => unitsApi.release(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['units', projectId] });
      queryClient.invalidateQueries({ queryKey: ['inventory-summary', projectId] });
      toast.success('Hold released');
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  if (!unit) return null;

  const statusCfg = UNIT_STATUS_CONFIG[unit.status];
  const allowedTransitions = STATUS_TRANSITIONS[unit.status] ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Unit {unit.unitNumber}</SheetTitle>
          <SheetDescription>
            Floor {unit.floor ?? '—'} &middot; {unit.type} &middot; {unit.bhkConfig ?? unit.type}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          {/* Current status */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-neutral-700">Status:</span>
            <Badge variant="outline" className={statusCfg.className}>
              {statusCfg.label}
            </Badge>
          </div>

          {/* Unit details */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <DetailField label="Type" value={unit.type} />
            <DetailField label="Facing" value={unit.facing ?? '—'} />
            <DetailField
              label="Carpet Area"
              value={unit.carpetAreaSqft ? `${unit.carpetAreaSqft} sqft` : '—'}
            />
            <DetailField
              label="Built-up Area"
              value={unit.builtUpSqft ? `${unit.builtUpSqft} sqft` : '—'}
            />
            <DetailField
              label="Super Built-up"
              value={unit.superBuiltUpSqft ? `${unit.superBuiltUpSqft} sqft` : '—'}
            />
            <DetailField label="BHK Config" value={unit.bhkConfig ?? '—'} />
            <DetailField label="Base Price" value={formatPrice(unit.basePrice)} />
            <DetailField label="Current Price" value={formatPrice(unit.currentPrice)} />
          </div>

          {/* Hold info */}
          {unit.status === 'held' && (
            <div className="border-brand-yellow-200 bg-brand-yellow-50 rounded-lg border p-4">
              <p className="text-brand-yellow-700 text-sm font-medium">Unit is on hold</p>
              {unit.heldUntil && (
                <p className="text-brand-yellow-600 mt-1 text-xs">
                  Until: {new Date(unit.heldUntil).toLocaleString('en-IN')}
                </p>
              )}
              {unit.heldForLeadId && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    router.push(`/leads/${unit.heldForLeadId}`);
                  }}
                  className="text-brand-yellow-700 hover:text-brand-yellow-900 mt-2 inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
                >
                  Open linked lead
                  <ArrowUpRight className="size-3" />
                </button>
              )}
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                disabled={releaseMutation.isPending}
                onClick={() => releaseMutation.mutate(unit.id)}
              >
                {releaseMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Release Hold
              </Button>
            </div>
          )}

          {/* Status change */}
          {allowedTransitions.length > 0 && (
            <div className="space-y-3 border-t border-neutral-200 pt-4">
              <h3 className="text-sm font-medium text-neutral-900">Change Status</h3>

              <div className="space-y-1.5">
                <Label>New Status</Label>
                <Select
                  value={newStatus}
                  onValueChange={(val) => {
                    if (val) setNewStatus(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select new status" />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedTransitions.map((s) => (
                      <SelectItem key={s} value={s}>
                        {UNIT_STATUS_CONFIG[s].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Input
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for status change"
                />
              </div>

              <Button
                disabled={!newStatus || changeStatusMutation.isPending}
                onClick={() =>
                  changeStatusMutation.mutate({
                    id: unit.id,
                    status: newStatus as UnitStatus,
                    reason: reason || undefined,
                  })
                }
              >
                {changeStatusMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Update Status
              </Button>
            </div>
          )}

          {/* Status history timeline */}
          <div className="space-y-3 border-t border-neutral-200 pt-4">
            <h3 className="flex items-center gap-1.5 text-sm font-medium text-neutral-900">
              <History className="size-4" />
              History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-neutral-500">No status changes recorded yet.</p>
            ) : (
              <ol className="space-y-2">
                {history.map((h) => {
                  const toCfg = UNIT_STATUS_CONFIG[h.toStatus as UnitStatus];
                  return (
                    <li
                      key={h.id}
                      className="flex items-start gap-2 rounded-md border border-neutral-200 bg-white p-2.5"
                    >
                      <span className="mt-0.5 inline-block size-2 shrink-0 rounded-full bg-neutral-400" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-neutral-700">
                          <span className="font-mono text-neutral-500">{h.fromStatus}</span>
                          <span className="mx-1 text-neutral-400">→</span>
                          <Badge
                            variant="outline"
                            className={toCfg?.className ?? 'bg-neutral-100 text-neutral-600'}
                          >
                            {toCfg?.label ?? h.toStatus}
                          </Badge>
                        </p>
                        {h.reason && (
                          <p className="mt-1 text-xs text-neutral-600">{h.reason}</p>
                        )}
                        <p className="mt-0.5 text-[11px] text-neutral-400">
                          {new Date(h.changedAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="text-sm font-medium text-neutral-900">{value}</p>
    </div>
  );
}
