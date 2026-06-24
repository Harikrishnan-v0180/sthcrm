'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Mic,
  Square,
  Upload,
  Loader2,
  Copy,
  Check,
  FileText,
  ChevronDown,
  ChevronUp,
  Link2,
} from 'lucide-react';
import { leadsApi } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

// ── Language config ────────────────────────────────────────────────────────

const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिंदी' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
] as const;

type LangCode = (typeof LANGUAGES)[number]['code'];

// ── Types ──────────────────────────────────────────────────────────────────

interface ActionItem {
  action: string;
  owner: string;
  due: string | null;
}

interface MomResult {
  transcript: string;
  summary: string;
  key_points: string[];
  decisions: string[];
  action_items: ActionItem[];
  follow_up_date: string | null;
  error?: string;
}

// ── Constants ──────────────────────────────────────────────────────────────

const SPEED_API = process.env.NEXT_PUBLIC_SPEED_AI_WS_URL
  ? process.env.NEXT_PUBLIC_SPEED_AI_WS_URL.replace('ws://', 'http://')
      .replace('wss://', 'https://')
      .replace('/ws', '')
  : 'http://127.0.0.1:8001';

const MIN_RECORD_MS = 1_000;

// ── Recorder hook ──────────────────────────────────────────────────────────

function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const mrRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);

  const start = useCallback(async (): Promise<void> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const mr = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.start(250);
      mrRef.current = mr;
      startRef.current = Date.now();
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
      }, 500);
    } catch {
      toast.error('Microphone access denied.');
    }
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mr = mrRef.current;
      if (!mr) {
        resolve(null);
        return;
      }
      if (timerRef.current) clearInterval(timerRef.current);
      setRecording(false);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        mr.stream.getTracks().forEach((t) => t.stop());
        mrRef.current = null;
        if (Date.now() - startRef.current < MIN_RECORD_MS || blob.size < 200) {
          toast.warning('Recording too short — try again.');
          resolve(null);
        } else {
          resolve(blob);
        }
      };
      mr.stop();
    });
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
    },
    [],
  );

  return { recording, elapsed, start, stop };
}

// ── MOM result sections ────────────────────────────────────────────────────

function Section({
  title,
  badge,
  children,
  defaultOpen = true,
}: {
  title: string;
  badge?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card>
      <CardHeader className="cursor-pointer py-3 select-none" onClick={() => setOpen((p) => !p)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          <div className="flex items-center gap-2">
            {badge !== undefined && badge > 0 && <Badge variant="secondary">{badge}</Badge>}
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </div>
        </div>
      </CardHeader>
      {open && <CardContent className="pt-0">{children}</CardContent>}
    </Card>
  );
}

// ── AttachLeadDialog ───────────────────────────────────────────────────────

function AttachLead({ note, onDone }: { note: string; onDone: () => void }) {
  const [leadId, setLeadId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!leadId.trim()) {
      toast.error('Enter a lead ID.');
      return;
    }
    setSaving(true);
    try {
      await leadsApi.addNote(leadId.trim(), { noteText: note });
      toast.success('MOM saved to lead.');
      onDone();
    } catch {
      toast.error('Failed to attach. Check the lead ID.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex gap-2">
      <Input
        placeholder="Lead UUID"
        value={leadId}
        onChange={(e) => setLeadId(e.target.value)}
        className="text-sm"
      />
      <Button size="sm" onClick={handleSave} disabled={saving}>
        {saving ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
      </Button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function MomPage() {
  const { recording, elapsed, start, stop } = useAudioRecorder();
  const [mom, setMom] = useState<MomResult | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [copied, setCopied] = useState(false);
  const [language, setLanguage] = useState<LangCode>('en');
  const fileRef = useRef<HTMLInputElement>(null);

  const generateMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      const res = await fetch(`${SPEED_API}/mom/generate`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (res.status === 401) throw new Error('Session expired. Please refresh the page.');
      if (res.status === 413) throw new Error('Audio file too large. Max 25 MB.');
      if (!res.ok) throw new Error(`Speed AI server error (${res.status}). Is it running?`);
      return res.json() as Promise<MomResult>;
    },
    onSuccess: (data) => {
      if (data.error) {
        setMom(data);
        toast.error(data.error);
        return;
      }
      setMom(data);
      setShowTranscript(false);
      setShowAttach(false);
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Could not reach Speed AI server.'),
  });

  const submitAudio = (blob: Blob, filename: string) => {
    const fd = new FormData();
    fd.append('audio', blob, filename);
    fd.append('language', language);
    generateMutation.mutate(fd);
  };

  const handleRecord = async () => {
    if (recording) {
      const blob = await stop();
      if (blob) submitAudio(blob, 'recording.webm');
    } else {
      setMom(null);
      await start();
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error('Audio file too large. Max 25 MB.');
      e.target.value = '';
      return;
    }
    const fd = new FormData();
    fd.append('audio', file, file.name);
    fd.append('language', language);
    setMom(null);
    generateMutation.mutate(fd);
    e.target.value = '';
  };

  const formatMomText = (m: MomResult) =>
    [
      `MINUTES OF MEETING`,
      ``,
      `SUMMARY`,
      m.summary,
      ``,
      `KEY POINTS`,
      ...(m.key_points ?? []).map((p) => `• ${p}`),
      ``,
      `DECISIONS`,
      ...(m.decisions ?? []).map((d) => `• ${d}`),
      ``,
      `ACTION ITEMS`,
      ...(m.action_items ?? []).map(
        (a) => `• ${a.action} — ${a.owner}${a.due ? ` (by ${a.due})` : ''}`,
      ),
      ...(m.follow_up_date ? [``, `Follow-up: ${m.follow_up_date}`] : []),
    ].join('\n');

  const handleCopy = () => {
    if (!mom) return;
    navigator.clipboard.writeText(formatMomText(mom));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loading = generateMutation.isPending;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900">Meeting Notes</h1>
        <p className="mt-1 text-sm text-slate-500">
          Record or upload any meeting audio. Speed AI extracts a structured MOM automatically.
        </p>
      </div>

      {/* Input card */}
      <Card>
        {/* Language picker — always visible in header */}
        <CardHeader className="pt-4 pb-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Meeting language</span>
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  disabled={recording || loading}
                  onClick={() => setLanguage(lang.code)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium transition-all',
                    language === lang.code
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 disabled:opacity-40',
                  )}
                >
                  {lang.native}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 pb-5">
          {recording ? (
            /* ── Active recording state ── */
            <div className="flex flex-col items-center gap-4">
              <div className="relative flex items-center justify-center">
                <span className="absolute inline-flex h-24 w-24 animate-ping rounded-full bg-red-400 opacity-30" />
                <button
                  onClick={handleRecord}
                  className="relative flex h-20 w-20 items-center justify-center rounded-full bg-red-500 text-white shadow-lg shadow-red-200 transition-transform hover:scale-105 active:scale-95"
                  aria-label="Stop recording"
                >
                  <Square size={26} />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                <span className="font-mono text-lg font-semibold text-slate-800 tabular-nums">
                  {Math.floor(elapsed / 60)
                    .toString()
                    .padStart(2, '0')}
                  :{(elapsed % 60).toString().padStart(2, '0')}
                </span>
              </div>
              <p className="text-sm text-slate-500">Recording — tap to stop and generate MOM</p>
            </div>
          ) : loading ? (
            /* ── Processing state ── */
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 size={36} className="animate-spin text-slate-400" />
              <p className="text-sm text-slate-500">Transcribing &amp; extracting MOM…</p>
            </div>
          ) : (
            /* ── Idle state ── */
            <div className="flex flex-col items-center gap-4">
              <button
                onClick={handleRecord}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-900 text-white shadow-md transition-all hover:bg-slate-700 hover:shadow-lg active:scale-95"
                aria-label="Start recording"
              >
                <Mic size={28} />
              </button>
              <p className="text-sm text-slate-500">Tap to start — tap again when done</p>
              <div className="flex w-full max-w-xs items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={handleUpload}
              />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload size={14} className="mr-1.5" />
                Upload audio file
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transcript-only state: server returned an error but we have the raw transcript */}
      {mom?.error && mom.transcript && (
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {mom.error}
          </div>
          <div>
            <button
              onClick={() => setShowTranscript((p) => !p)}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600"
            >
              <FileText size={12} />
              {showTranscript ? 'Hide transcript' : 'View transcript'}
            </button>
            {showTranscript && (
              <Textarea
                readOnly
                value={mom.transcript}
                rows={6}
                className="mt-2 resize-none font-mono text-xs"
              />
            )}
          </div>
        </div>
      )}

      {/* MOM result */}
      {mom && !mom.error && (
        <div className="space-y-3">
          {/* Summary */}
          <Section title="Summary" defaultOpen>
            {mom.summary ? (
              <p className="text-sm leading-relaxed text-slate-700">{mom.summary}</p>
            ) : (
              <p className="text-sm text-slate-400 italic">No summary extracted.</p>
            )}
          </Section>

          {/* Key points */}
          {(mom.key_points ?? []).length > 0 && (
            <Section title="Key Points" badge={mom.key_points.length}>
              <ul className="space-y-1.5">
                {mom.key_points.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    {p}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Decisions */}
          {(mom.decisions ?? []).length > 0 && (
            <Section title="Decisions" badge={mom.decisions.length}>
              <ul className="space-y-1.5">
                {mom.decisions.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check size={14} className="mt-0.5 shrink-0 text-green-600" />
                    {d}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Action items */}
          {(mom.action_items ?? []).length > 0 && (
            <Section title="Action Items" badge={mom.action_items.length}>
              <div className="space-y-2">
                {mom.action_items.map((a, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <p className="text-sm text-slate-800">{a.action}</p>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-medium text-slate-600">{a.owner}</p>
                      {a.due && <p className="text-xs text-slate-400">{a.due}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Follow-up */}
          {mom.follow_up_date && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-2.5">
              <span className="text-xs font-medium text-blue-700">Follow-up:</span>
              <span className="text-xs text-blue-600">{mom.follow_up_date}</span>
            </div>
          )}

          {/* Transcript toggle */}
          <button
            onClick={() => setShowTranscript((p) => !p)}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600"
          >
            <FileText size={12} />
            {showTranscript ? 'Hide transcript' : 'View transcript'}
          </button>
          {showTranscript && (
            <Textarea
              readOnly
              value={mom.transcript}
              rows={6}
              className="resize-none font-mono text-xs"
            />
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check size={14} className="mr-1.5 text-green-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={14} className="mr-1.5" />
                  Copy MOM
                </>
              )}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowAttach((p) => !p)}>
              <Link2 size={14} className="mr-1.5" />
              Attach to lead
            </Button>
          </div>

          {showAttach && (
            <div className="rounded-lg border border-slate-200 p-3">
              <Label className="mb-2 block text-xs text-slate-500">
                Paste the lead UUID to attach this MOM as a note
              </Label>
              <AttachLead note={formatMomText(mom)} onDone={() => setShowAttach(false)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
