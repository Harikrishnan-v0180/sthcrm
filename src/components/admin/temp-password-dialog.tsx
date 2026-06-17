'use client';

import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface TempPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userName: string;
  phone: string;
  temporaryPassword: string;
}

export function TempPasswordDialog({
  open,
  onOpenChange,
  userName,
  phone,
  temporaryPassword,
}: TempPasswordDialogProps) {
  const [reveal, setReveal] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard might be unavailable (e.g. non-HTTPS) — silent fail; admin can still read the value.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="bg-brand-yellow-50 text-brand-yellow-700 mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
            <KeyRound className="size-5" />
          </div>
          <DialogTitle className="text-center">Temporary password ready</DialogTitle>
          <DialogDescription className="text-center">
            Share this one-time password with <span className="font-medium">{userName}</span>{' '}
            ({phone}). They’ll be asked to set their own password on first login.
          </DialogDescription>
        </DialogHeader>

        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-500">Temporary password</div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <code className="font-mono text-lg font-semibold text-neutral-900 select-all">
              {reveal ? temporaryPassword : '•'.repeat(temporaryPassword.length)}
            </code>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setReveal((r) => !r)}
                aria-label={reveal ? 'Hide password' : 'Show password'}
              >
                {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={copy}>
                {copied ? (
                  <>
                    <Check className="mr-1.5 size-4" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 size-4" /> Copy
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        <p className="text-xs text-neutral-500">
          For security, this password is shown only once and is not stored in plain text. If lost,
          you can issue a new one by resetting the user.
        </p>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
