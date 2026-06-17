'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Phone, Delete, Loader2 } from 'lucide-react';
import { telephonyApi } from '@/lib/api/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CallContactType } from '@/lib/api/types';

interface SuggestionContact {
  id: string;            // namespaced: "lead-uuid" / "cp-uuid" / "user-uuid"
  type: CallContactType;
  name: string;
  phone: string;
  leadId?: string;       // used by click-to-call to link the lead
}

interface DialPadProps {
  /**
   * Unified contact list passed from the page — used to suggest matches as
   * the user types digits. Letters are ignored; we match on the raw phone
   * number (last 6+ digits typed).
   */
  contacts: SuggestionContact[];
  onCallPlaced?: () => void;
}

const KEYS: Array<{ digit: string; subtext?: string }> = [
  { digit: '1' },
  { digit: '2', subtext: 'ABC' },
  { digit: '3', subtext: 'DEF' },
  { digit: '4', subtext: 'GHI' },
  { digit: '5', subtext: 'JKL' },
  { digit: '6', subtext: 'MNO' },
  { digit: '7', subtext: 'PQRS' },
  { digit: '8', subtext: 'TUV' },
  { digit: '9', subtext: 'WXYZ' },
  { digit: '*' },
  { digit: '0', subtext: '+' },
  { digit: '#' },
];

function formatDisplay(raw: string): string {
  // +91XXXXXXXXXX → +91 XXXXX XXXXX  (display-only formatting)
  if (raw.startsWith('+91') && raw.length === 13) {
    return `+91 ${raw.slice(3, 8)} ${raw.slice(8)}`;
  }
  if (raw.length === 10 && /^[6-9]/.test(raw)) {
    return `${raw.slice(0, 5)} ${raw.slice(5)}`;
  }
  return raw;
}

function normaliseForCall(raw: string): string {
  // Strip everything except + and digits, then ensure +91 prefix for 10-digit IN numbers.
  const clean = raw.replace(/[^\d+]/g, '');
  if (clean.startsWith('+')) return clean;
  if (clean.length === 10 && /^[6-9]/.test(clean)) return `+91${clean}`;
  return clean;
}

export function DialPad({ contacts, onCallPlaced }: DialPadProps) {
  const [number, setNumber] = useState('');

  // Suggestions = contacts whose phone digits contain the typed digits.
  const suggestions = useMemo(() => {
    if (number.length < 3) return [];
    const digits = number.replace(/[^\d]/g, '');
    if (!digits) return [];
    return contacts
      .filter((c) => c.phone.replace(/[^\d]/g, '').includes(digits))
      .slice(0, 5);
  }, [number, contacts]);

  const call = useMutation({
    mutationFn: (target: { phone: string; leadId?: string; contact?: SuggestionContact }) => {
      const phone = normaliseForCall(target.phone);
      return telephonyApi.clickToCall({
        leadId: target.leadId,
        contactType: target.contact?.type,
        contactId: target.contact
          ? target.contact.id.split('-').slice(1).join('-')
          : undefined,
        contactName: target.contact?.name,
        customerPhone: phone,
      });
    },
    onSuccess: () => {
      toast.success('Call initiated');
      setNumber('');
      onCallPlaced?.();
    },
    onError: () => toast.error('Could not place call'),
  });

  function appendDigit(d: string) {
    setNumber((prev) => (prev + d).slice(0, 16));
  }
  function backspace() {
    setNumber((prev) => prev.slice(0, -1));
  }
  function handleDial() {
    if (!number || number.length < 3) {
      toast.error('Type a number first');
      return;
    }
    // If exactly one suggestion matches, attribute the call to that contact.
    const onlyMatch = suggestions.length === 1 ? suggestions[0] : undefined;
    // Log + (in real-telephony mode) place via backend.
    call.mutate({
      phone: number,
      leadId: onlyMatch?.leadId,
      contact: onlyMatch,
    });
    // On phones, also open the native dialer so the rep can talk on the same
    // device they're using the CRM on. Desktop browsers will just ignore the
    // tel: link (or prompt for a tel handler), which is the correct fallback.
    const dial = normaliseForCall(number);
    if (dial) {
      window.location.href = `tel:${dial}`;
    }
  }

  return (
    <Card className="flex h-full flex-col p-4">
      <div className="mb-3 flex items-center gap-2">
        <Phone className="text-brand-red-600 size-4" />
        <h3 className="text-sm font-semibold">Dial Pad</h3>
      </div>

      {/* Number display */}
      <div className="relative">
        <input
          type="tel"
          value={formatDisplay(number)}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/[^\d+*#]/g, '');
            setNumber(cleaned.slice(0, 16));
          }}
          placeholder="Type or tap a number"
          className="font-display border-input focus-visible:ring-ring/50 h-12 w-full rounded-lg border bg-transparent px-3 text-center text-xl tracking-wider transition-colors outline-none focus-visible:ring-3"
        />
        {number && (
          <button
            type="button"
            onClick={backspace}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100"
            aria-label="Backspace"
          >
            <Delete className="size-4" />
          </button>
        )}
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <ul className="mt-2 max-h-32 overflow-y-auto rounded-md border border-neutral-200 bg-neutral-50 text-xs">
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  call.mutate({ phone: s.phone, leadId: s.leadId, contact: s });
                  const dial = normaliseForCall(s.phone);
                  if (dial) window.location.href = `tel:${dial}`;
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white"
              >
                <span className="min-w-0 truncate font-medium text-neutral-900">
                  {s.name}
                </span>
                <span className="shrink-0 text-neutral-500">
                  {formatDisplay(s.phone)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Keypad */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button
            key={k.digit}
            type="button"
            onClick={() => appendDigit(k.digit)}
            className="hover:border-brand-red-300 hover:bg-brand-red-50/40 active:bg-brand-red-100 flex h-12 flex-col items-center justify-center rounded-lg border border-neutral-200 bg-white transition-colors"
          >
            <span className="font-display text-base font-semibold text-neutral-900">
              {k.digit}
            </span>
            {k.subtext && (
              <span className="text-[9px] tracking-wider text-neutral-400 uppercase">
                {k.subtext}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Call button */}
      <Button
        onClick={handleDial}
        size="lg"
        className={cn('mt-3 h-12 w-full', call.isPending && 'cursor-not-allowed')}
        disabled={!number || call.isPending}
      >
        {call.isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Placing call…
          </>
        ) : (
          <>
            <Phone className="mr-2 size-4" />
            Call
          </>
        )}
      </Button>
    </Card>
  );
}
