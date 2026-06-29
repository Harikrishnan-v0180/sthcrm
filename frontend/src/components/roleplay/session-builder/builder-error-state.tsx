'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  message?: string;
  onRetry?: () => void;
}

export function BuilderErrorState({ message, onRetry }: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-red-100 bg-red-50 py-12">
      <div className="flex size-12 items-center justify-center rounded-full bg-red-100">
        <AlertCircle className="size-6 text-red-500" />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-red-800">Analysis Failed</p>
        <p className="mt-1 text-xs text-red-600 max-w-sm">
          {message ?? 'Something went wrong while analysing your performance. Please try again.'}
        </p>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="border-red-200 text-red-700 hover:bg-red-100">
          <RefreshCw className="mr-1.5 size-3.5" />
          Try Again
        </Button>
      )}
    </div>
  );
}
