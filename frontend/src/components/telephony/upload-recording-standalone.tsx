'use client';

import { useState, useRef, useMemo, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, FileAudio, Sparkles, Loader2, X } from 'lucide-react';
import { leadsApi, telephonyApi } from '@/lib/api/client';
import type { CallDirection, LeadResponse } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * Standalone version of the upload dialog for the Calls page. The original
 * upload-recording-dialog.tsx requires a known leadId because it's opened
 * from a lead's detail page. Here the operator picks the lead first via a
 * search input, then the rest of the form is identical.
 */
const MAX_SIZE_MB = 50;
const OK_EXTENSIONS = ['mp3', 'm4a', 'wav', 'aac', '3gp', 'amr', 'ogg', 'webm'];

interface Props {
  trigger?: React.ReactNode;
  onUploaded?: () => void;
}

export function UploadRecordingStandalone({ trigger, onUploaded }: Props) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [leadQuery, setLeadQuery] = useState('');
  const [selectedLead, setSelectedLead] = useState<LeadResponse | null>(null);
  const [direction, setDirection] = useState<CallDirection>('outbound');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Debounce so we don't hit /leads?q= on every keystroke.
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(leadQuery.trim()), 250);
    return () => window.clearTimeout(t);
  }, [leadQuery]);

  const { data: leadsPage } = useQuery({
    queryKey: ['upload-recording-leads', debouncedQuery],
    // Server-side ILIKE via q= when the user typed something, else show the
    // 30 newest leads as a starter list.
    queryFn: () =>
      leadsApi
        .list({
          page: 0,
          size: debouncedQuery ? 8 : 30,
          archived: false,
          ...(debouncedQuery ? { q: debouncedQuery } : {}),
        })
        .then((r) => r.data),
    enabled: open,
  });
  const matches = useMemo(() => (leadsPage?.content ?? []).slice(0, 8), [leadsPage]);

  function reset() {
    setFile(null);
    setLeadQuery('');
    setSelectedLead(null);
    setDirection('outbound');
    setDuration('');
    setNotes('');
    setDragOver(false);
  }

  function setFileSafely(f: File | null | undefined) {
    if (!f) return;
    if (f.size > MAX_SIZE_MB * 1024 * 1024) {
      toast.error(`File too large — max ${MAX_SIZE_MB} MB.`);
      return;
    }
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (!OK_EXTENSIONS.includes(ext) && !f.type.startsWith('audio/')) {
      toast.error('Unsupported audio format. Use MP3, M4A, WAV, AAC, 3GP, AMR, OGG, or WebM.');
      return;
    }
    setFile(f);
  }

  const upload = useMutation({
    mutationFn: () => {
      if (!file || !selectedLead) throw new Error('Missing file or lead');
      return telephonyApi.uploadRecording({
        file,
        leadId: selectedLead.id,
        customerPhone: selectedLead.phone,
        direction,
        durationSeconds: duration ? Number(duration) : undefined,
        notes: notes || undefined,
      });
    },
    onSuccess: () => {
      toast.success('Recording uploaded — transcription starting…');
      queryClient.invalidateQueries({ queryKey: ['calls-recent'] });
      onUploaded?.();
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message || 'Upload failed'),
  });

  function handleSubmit() {
    if (!file) {
      toast.error('Pick an audio file first');
      return;
    }
    if (!selectedLead) {
      toast.error('Pick the lead this call belongs to');
      return;
    }
    upload.mutate();
  }

  return (
    <>
      {trigger ? (
        <span onClick={() => setOpen(true)}>{trigger}</span>
      ) : (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Upload className="mr-1.5 size-3.5" />
          Upload Recording
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) reset();
        }}
      >
        <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileAudio className="text-brand-navy-600 size-5" />
            Upload Call Recording
          </DialogTitle>
          <DialogDescription>
            For calls made outside the app (personal mobile, landline, WhatsApp
            call). The audio gets transcribed and Claude extracts intent +
            summary automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              setFileSafely(e.dataTransfer.files[0]);
            }}
            onClick={() => fileInput.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-5 text-center transition-colors ${
              dragOver
                ? 'border-brand-red-400 bg-brand-red-50/40'
                : 'border-neutral-300 hover:border-neutral-400'
            }`}
          >
            <input
              ref={fileInput}
              type="file"
              accept="audio/*,.mp3,.m4a,.wav,.aac,.3gp,.amr,.ogg,.webm"
              className="hidden"
              onChange={(e) => setFileSafely(e.target.files?.[0])}
            />
            {file ? (
              <div className="flex items-center gap-2 text-sm">
                <FileAudio className="text-brand-navy-600 size-4" />
                <span className="font-medium">{file.name}</span>
                <span className="text-xs text-neutral-500">
                  ({(file.size / 1024 / 1024).toFixed(1)} MB)
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="ml-1 rounded-md p-0.5 hover:bg-neutral-200"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <>
                <Upload className="size-6 text-neutral-400" />
                <p className="text-sm text-neutral-700">
                  <span className="font-medium">Click to choose</span> or drop an
                  audio file
                </p>
                <p className="text-[11px] text-neutral-500">
                  MP3 · M4A · WAV · AAC · 3GP · AMR · OGG · WebM — max {MAX_SIZE_MB}MB
                </p>
              </>
            )}
          </div>

          {/* Lead picker */}
          <div className="space-y-1.5">
            <Label htmlFor="lead-picker">Lead this call is about</Label>
            <Input
              id="lead-picker"
              placeholder="Search by name, phone, or LEAD-ID…"
              value={
                selectedLead
                  ? `${selectedLead.fullName} · ${selectedLead.displayId}`
                  : leadQuery
              }
              onChange={(e) => {
                setSelectedLead(null);
                setLeadQuery(e.target.value);
              }}
            />
            {!selectedLead && leadQuery.trim() && matches.length > 0 && (
              <ul className="max-h-44 overflow-y-auto rounded-md border border-neutral-200 bg-white text-sm">
                {matches.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-neutral-50"
                      onClick={() => {
                        setSelectedLead(l);
                        setLeadQuery('');
                      }}
                    >
                      <span className="font-medium text-neutral-900">{l.fullName}</span>
                      <span className="text-xs text-neutral-500">
                        {l.displayId} · {l.phone}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Direction + duration row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Direction</Label>
              <Select
                value={direction}
                onValueChange={(v) => v && setDirection(v as CallDirection)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="outbound">Outbound (we called them)</SelectItem>
                  <SelectItem value="inbound">Inbound (they called us)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="duration">Duration (sec, optional)</Label>
              <Input
                id="duration"
                type="number"
                min={0}
                placeholder="e.g. 145"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="Anything the AI should know — e.g. customer was in a hurry, follow-up needed."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* AI-processing notice */}
          <div className="bg-brand-yellow-50/60 border-brand-yellow-200 flex items-start gap-2 rounded-md border p-2.5 text-xs">
            <Sparkles className="text-brand-yellow-700 mt-0.5 size-3.5 shrink-0" />
            <span className="text-neutral-700">
              After upload: Whisper transcribes (EN + HI + TE), then Claude
              extracts <b>summary</b>, <b>intent</b>, <b>confidence</b>,{' '}
              <b>objections</b>, and <b>next steps</b>. Results appear here +
              on the lead's call timeline in ~30 seconds.
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={upload.isPending}>
            {upload.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Upload className="mr-2 size-4" />
                Upload &amp; Transcribe
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
