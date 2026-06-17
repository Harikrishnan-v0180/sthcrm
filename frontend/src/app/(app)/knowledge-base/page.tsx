'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react';
import { projectsApi } from '@/lib/api/client';
import type { ProjectResponse } from '@/lib/api/types';
import { useAuthStore } from '@/lib/store/auth-store';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { KbDocumentsTab } from '@/components/kb/kb-documents-tab';
import { KbChatTab } from '@/components/kb/kb-chat-tab';

const MANAGE_ROLES = ['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER'];

export default function KnowledgeBasePage() {
  const { user } = useAuthStore();
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', { page: 0, size: 200 }],
    queryFn: () => projectsApi.list({ page: 0, size: 200 }).then((res) => res.data),
  });

  const projects = projectsPage?.content ?? [];
  const canManage = user?.role !== undefined && MANAGE_ROLES.includes(user.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-neutral-900">Knowledge Base</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Upload project documents and ask questions to get instant answers.
          </p>
        </div>
      </div>

      {/* Project selector */}
      <div className="max-w-xs">
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Project</label>
        <Select value={selectedProjectId} onValueChange={(val) => { if (val) setSelectedProjectId(val); }}>
          <SelectTrigger>
            <SelectValue placeholder="Select a project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project: ProjectResponse) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!selectedProjectId ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
          <BookOpen className="mb-3 size-10 text-neutral-300" />
          <p className="text-sm text-neutral-600">Select a project to get started.</p>
        </div>
      ) : (
        <Tabs defaultValue="documents">
          <TabsList>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="chat">Chat</TabsTrigger>
          </TabsList>

          <TabsContent value="documents">
            <KbDocumentsTab projectId={selectedProjectId} canManage={canManage} />
          </TabsContent>

          <TabsContent value="chat">
            <KbChatTab projectId={selectedProjectId} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
