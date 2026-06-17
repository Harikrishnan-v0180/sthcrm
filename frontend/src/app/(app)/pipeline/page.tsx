'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { leadsApi, projectsApi } from '@/lib/api/client';
import type { CreateLeadRequest, ProjectResponse } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { KanbanBoard } from '@/components/leads/kanban-board';
import { LeadFormDrawer } from '@/components/leads/lead-form-drawer';

export default function PipelinePage() {
  const queryClient = useQueryClient();
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { status: undefined, page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  const projects = projectsPage?.content ?? [];

  const createMutation = useMutation({
    mutationFn: (data: CreateLeadRequest) => leadsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kanban'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setCreateOpen(false);
      toast.success('Lead created');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-neutral-900 sm:text-2xl">
            Pipeline
          </h1>
          <p className="mt-1 hidden text-sm text-neutral-600 sm:block">
            Drag and drop leads between stages to update their progress
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Select
            value={projectFilter}
            onValueChange={(val) => setProjectFilter(!val || val === 'all' ? '' : val)}
          >
            <SelectTrigger className="w-full min-w-0 flex-1 sm:w-48 sm:flex-none">
              <SelectValue placeholder="All Projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p: ProjectResponse) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button onClick={() => setCreateOpen(true)} className="shrink-0">
            <Plus className="size-4 sm:mr-2" />
            <span className="hidden sm:inline">New Lead</span>
          </Button>
        </div>
      </div>

      <KanbanBoard projectId={projectFilter || undefined} />

      <LeadFormDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={async (data) => {
          // Pipeline page only opens the drawer in create mode.
          await createMutation.mutateAsync(data as CreateLeadRequest);
        }}
        projects={projects}
      />
    </div>
  );
}
