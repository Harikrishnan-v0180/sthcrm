'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, MessageSquareText, Search } from 'lucide-react';
import { whatsappApi } from '@/lib/api/client';
import type { WhatsAppTemplateResponse } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { extractErrorMessage } from '@/components/leads/lead-config';

/** Returns the highest {{N}} index in a body text — i.e. how many variables the template expects. */
function countVariables(body: string): number {
  const re = /\{\{\s*(\d+)\s*\}\}/g;
  let max = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    max = Math.max(max, Number(m[1]) || 0);
  }
  return max;
}

export default function WhatsAppTemplatesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<WhatsAppTemplateResponse | null>(null);
  const [bodyDraft, setBodyDraft] = useState('');

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: () => whatsappApi.listTemplates().then((r) => r.data),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.bodyText ?? '').toLowerCase().includes(q)
    );
  }, [templates, search]);

  const updateMutation = useMutation({
    mutationFn: (vars: { id: string; bodyText: string }) =>
      whatsappApi.updateTemplate(vars.id, { bodyText: vars.bodyText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-templates'] });
      toast.success('Template body saved');
      setEditing(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  function openEditor(t: WhatsAppTemplateResponse) {
    setEditing(t);
    setBodyDraft(t.bodyText ?? '');
  }

  const draftVarCount = countVariables(bodyDraft);

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold text-neutral-900">
          WhatsApp Templates
        </h1>
        <p className="text-sm text-neutral-600">
          Paste each template&apos;s body text from AiSensy. The broadcast composer reads the{' '}
          <code className="rounded bg-neutral-100 px-1 text-[11px]">{'{{n}}'}</code> placeholders
          to render the right number of variable inputs.
        </p>
      </header>

      <div className="relative w-full max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
        <Input
          placeholder="Search by name or body..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 pl-9 text-sm"
        />
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-neutral-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-200 text-center">
          <MessageSquareText className="size-8 text-neutral-300" />
          <p className="mt-2 text-sm text-neutral-500">No templates match</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-neutral-50 text-left text-[11px] font-medium tracking-wide text-neutral-600 uppercase">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Category</th>
                <th className="px-4 py-2">Body</th>
                <th className="px-4 py-2 text-center">Variables</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const vars = countVariables(t.bodyText ?? '');
                const stub = !t.bodyText || t.bodyText.trim().endsWith('(synced from AiSensy)');
                return (
                  <tr key={t.id} className="border-t border-neutral-100">
                    <td className="px-4 py-3 font-medium text-neutral-900">{t.name}</td>
                    <td className="px-4 py-3 text-neutral-600">{t.category}</td>
                    <td className="max-w-md truncate px-4 py-3 text-neutral-600">
                      {stub ? (
                        <span className="text-amber-600 italic">Body not set — paste from AiSensy</span>
                      ) : (
                        <span className="line-clamp-1">{t.bodyText}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {vars > 0 ? <Badge variant="outline">{vars}</Badge> : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => openEditor(t)}>
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Sheet open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{editing?.name}</SheetTitle>
            <SheetDescription>
              Paste the body text exactly as approved in AiSensy. Include the{' '}
              <code>{'{{1}}'}</code>, <code>{'{{2}}'}</code> placeholders.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <div className="space-y-1.5">
              <Label>Body</Label>
              <Textarea
                value={bodyDraft}
                onChange={(e) => setBodyDraft(e.target.value)}
                rows={10}
                placeholder="Hi {{1}}, your booking of ₹{{2}} at {{3}} is confirmed for {{4}}."
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-neutral-500">
                Variables detected:{' '}
                <span className="font-medium text-neutral-700">{draftVarCount}</span>
              </p>
            </div>
          </div>
          <SheetFooter>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                editing && updateMutation.mutate({ id: editing.id, bodyText: bodyDraft.trim() })
              }
              disabled={!bodyDraft.trim() || updateMutation.isPending}
            >
              {updateMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
