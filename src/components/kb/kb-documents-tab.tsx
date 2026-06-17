'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, Trash2, FileText, Loader2 } from 'lucide-react';
import { knowledgeBaseApi } from '@/lib/api/client';
import type { KbDocumentResponse, DocumentStatus } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { KbUploadDialog } from './kb-upload-dialog';

const STATUS_CONFIG: Record<DocumentStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  processing: { label: 'Processing', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  indexed: { label: 'Indexed', className: 'bg-green-50 text-green-700 border-green-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
};

interface KbDocumentsTabProps {
  projectId: string;
  canManage: boolean;
}

export function KbDocumentsTab({ projectId, canManage }: KbDocumentsTabProps) {
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data: documentsPage, isLoading } = useQuery({
    queryKey: ['kb-documents', projectId],
    queryFn: () => knowledgeBaseApi.listDocuments(projectId).then((res) => res.data),
    enabled: !!projectId,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => knowledgeBaseApi.deleteDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kb-documents', projectId] });
      toast.success('Document deleted');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const documents = documentsPage?.content ?? [];

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-neutral-700">
          Documents ({documents.length})
        </h3>
        {canManage && (
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <Upload className="mr-1.5 size-4" />
            Upload Document
          </Button>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
          <FileText className="mb-3 size-10 text-neutral-400" />
          <p className="text-sm text-neutral-600">No documents uploaded yet.</p>
          {canManage && (
            <p className="mt-1 text-xs text-neutral-400">
              Upload brochures, pricing sheets, or FAQ documents.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-neutral-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50">
                <th className="px-4 py-2.5 text-left font-medium text-neutral-600">File</th>
                <th className="px-4 py-2.5 text-left font-medium text-neutral-600">Type</th>
                <th className="px-4 py-2.5 text-left font-medium text-neutral-600">Size</th>
                <th className="px-4 py-2.5 text-left font-medium text-neutral-600">Status</th>
                <th className="px-4 py-2.5 text-left font-medium text-neutral-600">Chunks</th>
                {canManage && (
                  <th className="px-4 py-2.5 text-right font-medium text-neutral-600">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {documents.map((doc: KbDocumentResponse) => {
                const statusCfg = STATUS_CONFIG[doc.status];
                return (
                  <tr key={doc.id} className="border-b border-neutral-100 last:border-0">
                    <td className="max-w-[200px] truncate px-4 py-3 font-medium text-neutral-900">
                      {doc.fileName}
                    </td>
                    <td className="px-4 py-3 uppercase text-neutral-500">{doc.fileType}</td>
                    <td className="px-4 py-3 text-neutral-500">{formatFileSize(doc.fileSizeBytes)}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={statusCfg.className}>
                        {statusCfg.label}
                      </Badge>
                      {doc.status === 'failed' && doc.errorMessage && (
                        <p className="mt-1 max-w-[200px] truncate text-xs text-red-500" title={doc.errorMessage}>
                          {doc.errorMessage}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-500">{doc.totalChunks ?? '-'}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteMutation.mutate(doc.id)}
                          disabled={deleteMutation.isPending}
                          className="text-red-500 hover:text-red-700"
                        >
                          {deleteMutation.isPending ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {canManage && (
        <KbUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} projectId={projectId} />
      )}
    </div>
  );
}
