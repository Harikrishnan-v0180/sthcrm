'use client';

import { useState, useRef, useMemo, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, FileAudio, Sparkles, Loader2, X } from 'lucide-react';
import { leadsApi, telephonyApi } from '@/lib/api/client';
import type { CallDirection, LeadResponse } from '@/lib/api/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * Always-visible inline upload card for the Calls page (replaces the small
 * "Two ways to log a call" hint card). Identical functionality to the
 * dialog version — kept as a Card so admins don't have to click to discover
 * the upload flow.
 */
const MAX_SIZE_MB = 50;
const OK_EXTENSIONS = ['mp3', 'm4a', 'wav', 'aac', '3gp', 'amr', 'ogg', 'webm'];

interface Props {
  onUploaded?: () => void;
}

export function UploadRecordingCard({ onUploaded }: Props) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [leadQuery, setLeadQuery] = useState('');
  const [selectedLead, setSelectedLead] = useState<LeadResponse | null>(null);
  const [direction, setDirection] = useState<CallDirection>('outbound');
  const [duration, setDuration] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Debounce so we don't hit /leads?q= on every keystroke.
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(leadQuery.trim()), 250);
    return () => window.clearTimeout(t);
  }, [leadQuery]);

  const { data: leadsPage } = useQuery({
    queryKey: ['upload-card-leads', debouncedQuery],
    queryFn: () =>
      leadsApi
        .list({
          page: 0,
          size: debouncedQuery ? 6 : 30,
          archived: false,
          ...(debouncedQuery ? { q: debouncedQuery } : {}),
        })
        .then((r) => r.data),
  });
  const matches = useMemo(() => (leadsPage?.content ?? []).slice(0, 6), [leadsPage]);

  function reset() {
    setFile(null);
    setLeadQuery('');
    setSelectedLead(null);
    setDirection('outbound');
    setDuration('');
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
      toast.error('Unsupported audio format.');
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
      });
    },
    onSuccess: () => {
      toast.success('Recording uploaded — transcription starting…');
      queryClient.invalidateQueries({ queryKey: ['calls-recent'] });
      onUploaded?.();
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
      toast.error('Pick the lead this call is about');
      return;
    }
    upload.mutate();
  }

  return (
    <Card className="flex h-full flex-col p-4">
      <div className="mb-3 flex items-center gap-2">
        <FileAudio className="text-brand-navy-600 size-4" />
        <h3 className="text-sm font-semibold">Upload Call Recording</h3>
        <span className="ml-auto text-[11px] text-neutral-500">
          For calls made outside the app
        </span>
      </div>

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
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed p-4 text-center transition-colors ${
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
            <span className="max-w-[180px] truncate font-medium">{file.name}</span>
            <span className="text-xs text-neutral-500">
              ({(file.size / 1024 / 1024).toFixed(1)}MB)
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
            <Upload className="size-5 text-neutral-400" />
            <p className="text-sm text-neutral-700">
              <span className="font-medium">Click</span> or drop an audio file
            </p>
            <p className="text-[10px] text-neutral-500">
              MP3 · M4A · WAV · AAC · 3GP · AMR — max {MAX_SIZE_MB}MB
            </p>
          </>
        )}
      </div>

      {/* Lead picker */}
      <div className="mt-3 space-y-1">
        <Label htmlFor="upload-card-lead" className="text-xs">
          Lead this call is about
        </Label>
        <Input
          id="upload-card-lead"
          placeholder="Search by name, phone, or LEAD-ID"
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
          <ul className="max-h-32 overflow-y-auto rounded-md border border-neutral-200 bg-white text-sm">
            {matches.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-0.5 px-3 py-1.5 text-left hover:bg-neutral-50"
                  onClick={() => {
                    setSelectedLead(l);
                    setLeadQuery('');
                  }}
                >
                  <span className="text-xs font-medium text-neutral-900">
                    {l.fullName}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {l.displayId} · {l.phone}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Direction + duration */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Direction</Label>
          <Select
            value={direction}
            onValueChange={(v) => v && setDirection(v as CallDirection)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="outbound">Outbound</SelectItem>
              <SelectItem value="inbound">Inbound</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="upload-card-dur" className="text-xs">
            Duration (sec)
          </Label>
          <Input
            id="upload-card-dur"
            type="number"
            min={0}
            placeholder="optional"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>
      </div>

      {/* Submit button */}
      <Button
        onClick={handleSubmit}
        size="lg"
        className="mt-3 h-11 w-full"
        disabled={!file || !selectedLead || upload.isPending}
      >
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

      {/* AI note */}
      <div className="bg-brand-yellow-50/60 border-brand-yellow-200 mt-2 flex items-start gap-2 rounded-md border p-2 text-[11px] text-neutral-600">
        <Sparkles className="text-brand-yellow-700 mt-0.5 size-3.5 shrink-0" />
        <span>
          AI extracts <b>summary, intent, confidence, objections, next steps</b>{' '}
          in ~30 sec. Result appears in Recent Calls below.
        </span>
      </div>
    </Card>
  );
}
