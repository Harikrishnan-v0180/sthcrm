'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Settings2 } from 'lucide-react';
import { pipelineApi } from '@/lib/api/client';
import type { PipelineStageResponse, LossReasonResponse, ProblemDetail } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { AxiosError } from 'axios';

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

export default function AdminPipelinePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">
          Pipeline Configuration
        </h1>
        <p className="mt-1 hidden text-sm text-neutral-600 sm:block">
          Manage pipeline stages and loss reasons for your sales pipeline
        </p>
      </div>

      <Tabs defaultValue="stages">
        <TabsList>
          <TabsTrigger value="stages">Stages</TabsTrigger>
          <TabsTrigger value="loss-reasons">Loss Reasons</TabsTrigger>
        </TabsList>

        <TabsContent value="stages">
          <StagesTab />
        </TabsContent>
        <TabsContent value="loss-reasons">
          <LossReasonsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StagesTab() {
  const queryClient = useQueryClient();
  const [editingStage, setEditingStage] = useState<PipelineStageResponse | null>(null);
  const [editSlaHours, setEditSlaHours] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');

  const { data: stages = [], isLoading } = useQuery({
    queryKey: ['pipeline-stages'],
    queryFn: () => pipelineApi.stages().then((res) => res.data),
  });

  const updateMutation = useMutation({
    mutationFn: (params: {
      id: string;
      data: { displayName?: string; slaHours?: number; isActive?: boolean };
    }) => pipelineApi.updateStage(params.id, params.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipeline-stages'] });
      setEditingStage(null);
      toast.success('Stage updated');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function openEdit(stage: PipelineStageResponse) {
    setEditingStage(stage);
    setEditDisplayName(stage.displayName);
    setEditSlaHours(stage.slaHours?.toString() ?? '');
  }

  function handleSave() {
    if (!editingStage) return;
    const data: { displayName?: string; slaHours?: number } = {};
    if (editDisplayName !== editingStage.displayName) data.displayName = editDisplayName;
    if (editSlaHours !== (editingStage.slaHours?.toString() ?? '')) {
      data.slaHours = editSlaHours ? Number(editSlaHours) : undefined;
    }
    updateMutation.mutate({ id: editingStage.id, data });
  }

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-neutral-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-neutral-50">
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                Order
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                Name
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                Display Name
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                SLA Hours
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                Flags
              </TableHead>
              <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stages.map((stage: PipelineStageResponse) => (
              <TableRow key={stage.id} className="border-b border-neutral-100">
                <TableCell className="py-3 text-neutral-700">{stage.orderIndex}</TableCell>
                <TableCell className="py-3 font-mono text-sm text-neutral-500">
                  {stage.name}
                </TableCell>
                <TableCell className="py-3 font-medium text-neutral-900">
                  {stage.displayName}
                </TableCell>
                <TableCell className="py-3 text-neutral-700">
                  {stage.slaHours !== null ? `${stage.slaHours}h` : '\u2014'}
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex gap-1">
                    {stage.isWonStage && (
                      <Badge variant="outline" className="bg-success-50 text-success-700">
                        Won
                      </Badge>
                    )}
                    {stage.isLostStage && (
                      <Badge variant="outline" className="bg-neutral-100 text-neutral-500">
                        Lost
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="py-3">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(stage)}>
                    <Settings2 className="mr-1 size-4" />
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Sheet open={editingStage !== null} onOpenChange={(open) => !open && setEditingStage(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Edit Stage</SheetTitle>
            <SheetDescription>
              Update display properties for {editingStage?.name ?? 'stage'}.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-4 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="displayName">Display Name</Label>
              <Input
                id="displayName"
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slaHours">SLA Hours</Label>
              <Input
                id="slaHours"
                type="number"
                placeholder="e.g. 24"
                value={editSlaHours}
                onChange={(e) => setEditSlaHours(e.target.value)}
              />
              <p className="text-xs text-neutral-500">
                Alert threshold — leads in this stage longer than SLA will be flagged.
              </p>
            </div>
            <SheetFooter className="mt-auto px-0">
              <Button variant="secondary" onClick={() => setEditingStage(null)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateMutation.isPending}>
                Save
              </Button>
            </SheetFooter>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function LossReasonsTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');

  const { data: reasons = [], isLoading } = useQuery({
    queryKey: ['loss-reasons'],
    queryFn: () => pipelineApi.lossReasons().then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: () => pipelineApi.createLossReason({ name, category: category || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loss-reasons'] });
      setFormOpen(false);
      setName('');
      setCategory('');
      toast.success('Loss reason created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-neutral-900">Loss Reasons</h2>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="mr-1.5 size-4" />
          Add Reason
        </Button>
      </div>

      {reasons.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
          <p className="text-sm text-neutral-600">No loss reasons configured.</p>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => setFormOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Add Reason
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50">
                <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                  Name
                </TableHead>
                <TableHead className="text-xs font-medium tracking-wide text-neutral-600 uppercase">
                  Category
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reasons.map((r: LossReasonResponse) => (
                <TableRow key={r.id} className="border-b border-neutral-100">
                  <TableCell className="py-3 font-medium text-neutral-900">{r.name}</TableCell>
                  <TableCell className="py-3 text-neutral-500">{r.category ?? '\u2014'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Add Loss Reason</SheetTitle>
            <SheetDescription>
              Create a new predefined reason for lost or junk leads.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-4 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="reasonName">Name</Label>
              <Input
                id="reasonName"
                placeholder="e.g. Budget too high"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reasonCategory">Category</Label>
              <Input
                id="reasonCategory"
                placeholder="e.g. budget, competition, location"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <SheetFooter className="mt-auto px-0">
              <Button variant="secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!name.trim() || createMutation.isPending}
              >
                Create
              </Button>
            </SheetFooter>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
