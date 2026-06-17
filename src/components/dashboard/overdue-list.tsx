'use client';

import { AlertTriangle } from 'lucide-react';
import type { OverdueByExecutive } from '@/lib/api/types';

interface OverdueListProps {
  data: OverdueByExecutive[];
}

export function OverdueList({ data }: OverdueListProps) {
  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-500">No overdue follow-ups</p>;
  }

  return (
    <ul className="divide-y divide-neutral-100">
      {data.map((item) => (
        <li key={item.userId} className="flex items-center justify-between py-3 -mx-2 px-2 rounded-md transition-colors duration-150 hover:bg-neutral-50">
          <div className="flex items-center gap-2">
            <AlertTriangle className="text-brand-red-500 size-4" />
            <span className="text-sm font-medium text-neutral-800">{item.userName}</span>
          </div>
          <span className="bg-brand-red-100 text-brand-red-700 inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold">
            {item.overdueCount}
          </span>
        </li>
      ))}
    </ul>
  );
}
