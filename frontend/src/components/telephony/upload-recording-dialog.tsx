'use client';

import { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, Loader2, FileAudio } from 'lucide-react';
import { telephonyApi } from '@/lib/api/client';
import type { CallDirection } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const ACCEPTED_EXTENSIONS = ['mp3', 'm4a', 'wav', 'ogg', 'webm', 'aac'];
const ACCEPTED_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/aac',
];
const MAX_SIZE_MB = 25;

interface UploadRecordingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  customerPhone: string;
}

export function UploadRecordingDialog({
  open,
  onOpenChange,
  leadId,
  customerPhone,
}: UploadRecordingDialogProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [direction, setDirection] = useState<CallDirection>('outbound');
  const [durationMin, setDurationMin] = useState('');
  const [durationSec, setDurationSec] = useState('');
  const [notes, setNotes] = useState('');

  function resetForm() {
    setSelectedFile(null);
    setDirection('outbound');
    setDurationMin('');
    setDurationSec('');
    setNotes('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile) throw new Error('No file selected');

      const totalSeconds =
        (parseInt(durationMin || '0', 10) * 60) + parseInt(durationSec || '0', 10);

      return telephonyApi.uploadRecording({
        file: selectedFile,
        leadId,
        customerPhone,
        direction,
        durationSeconds: totalSeconds > 0 ? totalSeconds : undefined,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-calls', leadId] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline', leadId] });
      toast.success('Recording uploaded. Transcription will begin shortly.');
      resetForm();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || (!ACCEPTED_EXTENSIONS.includes(ext) && !ACCEPTED_MIME_TYPES.includes(file.type))) {
      toast.error('Unsupported file type. Please upload MP3, M4A, WAV, OGG, WebM, or AAC.');
      return;
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      toast.error(`File size exceeds ${MAX_SIZE_MB} MB limit.`);
      return;
    }

    setSelectedFile(file);
  }

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) resetForm();
        onOpenChange(val);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload Call Recording</DialogTitle>
          <DialogDescription>
            Upload a call recording to link it to this lead. It will be transcribed and analyzed
            automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* File picker */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.m4a,.wav,.ogg,.webm,.aac"
            onChange={handleFileChange}
            className="hidden"
          />

          {!selectedFile ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-neutral-300 p-8 text-neutral-500 transition-colors hover:border-neutral-400 hover:bg-neutral-50"
            >
              <Upload className="size-8" />
              <span className="text-sm font-medium">Click to select an audio file</span>
              <span className="text-xs text-neutral-400">
                MP3, M4A, WAV, OGG, WebM, or AAC (max {MAX_SIZE_MB} MB)
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
              <FileAudio className="size-8 shrink-0 text-neutral-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-900">{selectedFile.name}</p>
                <p className="text-xs text-neutral-500">{formatFileSize(selectedFile.size)}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              >
                Remove
              </Button>
            </div>
          )}

          {/* Call direction */}
          <div className="space-y-1.5">
            <Label>Call Direction</Label>
            <Select value={direction} onValueChange={(v) => setDirection(v as CallDirection)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="outbound">Outbound</SelectItem>
                <SelectItem value="inbound">Inbound</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Duration (optional) */}
          <div className="space-y-1.5">
            <Label>Call Duration (optional)</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0}
                placeholder="Min"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-24"
              />
              <span className="text-sm text-neutral-500">min</span>
              <Input
                type="number"
                min={0}
                max={59}
                placeholder="Sec"
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
                className="w-24"
              />
              <span className="text-sm text-neutral-500">sec</span>
            </div>
          </div>

          {/* Notes (optional) */}
          <div className="space-y-1.5">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Any context about this call..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => uploadMutation.mutate()}
            disabled={!selectedFile || uploadMutation.isPending}
          >
            {uploadMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
