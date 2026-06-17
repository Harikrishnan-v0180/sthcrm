'use client';

import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { unitsApi } from '@/lib/api/client';
import type { BulkUploadResponse, ProblemDetail } from '@/lib/api/types';
import { AxiosError } from 'axios';

function extractErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<ProblemDetail>;
  return axiosError.response?.data?.detail || 'An unexpected error occurred';
}

interface CsvUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}

export function CsvUploadDialog({ open, onOpenChange, projectId }: CsvUploadDialogProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<BulkUploadResponse | null>(null);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => unitsApi.bulkUpload(projectId, file).then((res) => res.data),
    onSuccess: (data) => {
      setResult(data);
      queryClient.invalidateQueries({ queryKey: ['units', projectId] });
      queryClient.invalidateQueries({ queryKey: ['inventory-summary', projectId] });
      if (data.failedCount === 0) {
        toast.success(`${data.successCount} units uploaded successfully`);
      } else {
        toast.warning(`${data.successCount} succeeded, ${data.failedCount} failed`);
      }
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setResult(null);
    }
  }

  function handleUpload() {
    if (selectedFile) {
      uploadMutation.mutate(selectedFile);
    }
  }

  function handleClose() {
    setSelectedFile(null);
    setResult(null);
    onOpenChange(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.csv')) {
      setSelectedFile(file);
      setResult(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Units CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV file to bulk-add units to this project.
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <div className="space-y-4">
            {/* Drop zone */}
            <div
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-neutral-300 p-8 transition-colors hover:border-neutral-400"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
            >
              <Upload className="mb-2 size-8 text-neutral-400" />
              <p className="text-sm font-medium text-neutral-700">
                {selectedFile ? selectedFile.name : 'Click or drag CSV file here'}
              </p>
              {selectedFile && (
                <p className="mt-1 text-xs text-neutral-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleFileSelect}
            />

            <DialogFooter>
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button disabled={!selectedFile || uploadMutation.isPending} onClick={handleUpload}>
                {uploadMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Upload
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Results */}
            <div className="grid grid-cols-3 gap-3">
              <ResultCard label="Total Rows" value={result.totalRows} />
              <ResultCard
                label="Success"
                value={result.successCount}
                icon={<CheckCircle2 className="text-success-600 size-4" />}
              />
              <ResultCard
                label="Failed"
                value={result.failedCount}
                icon={<AlertCircle className="text-brand-red-600 size-4" />}
              />
            </div>

            {/* Error list */}
            {result.errors.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-neutral-200">
                <table className="w-full text-xs">
                  <thead className="bg-neutral-50">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-medium text-neutral-600">Row</th>
                      <th className="px-3 py-1.5 text-left font-medium text-neutral-600">Field</th>
                      <th className="px-3 py-1.5 text-left font-medium text-neutral-600">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.errors.map((err, i) => (
                      <tr key={i} className="border-t border-neutral-100">
                        <td className="px-3 py-1.5 text-neutral-700">{err.row}</td>
                        <td className="px-3 py-1.5 text-neutral-700">{err.field}</td>
                        <td className="px-3 py-1.5 text-neutral-700">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <DialogFooter>
              <Button onClick={handleClose}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResultCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-center">
      <div className="flex items-center justify-center gap-1">
        {icon}
        <span className="text-lg font-semibold text-neutral-900">{value}</span>
      </div>
      <p className="text-xs text-neutral-500">{label}</p>
    </div>
  );
}
