'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { campaignsApi } from '@/lib/api/client';
import Link from 'next/link';
import { Megaphone, X, ChevronRight } from 'lucide-react';

const DISMISSED_KEY = 'sth-crm-dismissed-campaigns';

function getDismissed(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]');
  } catch {
    return [];
  }
}

export function PinnedCampaigns() {
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setDismissed(getDismissed());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const { data: campaignsPage } = useQuery({
    queryKey: ['campaigns-active-pinned'],
    queryFn: () => campaignsApi.list({ status: 'active', size: 5 }).then((res) => res.data),
    refetchInterval: 300000,
  });

  const campaigns = (campaignsPage?.content ?? []).filter((c) => !dismissed.includes(c.id));

  function dismiss(id: string) {
    const updated = [...dismissed, id];
    setDismissed(updated);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(updated));
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="size-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900">Pinned Campaigns</h3>
        </div>
        <Link
          href="/admin/campaigns"
          className="flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
          Campaigns Report <ChevronRight className="size-3" />
        </Link>
      </div>
      {campaigns.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">No active campaigns</p>
      ) : (
        <div className="space-y-1">
          {campaigns.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-slate-50"
            >
              <span className="text-sm text-slate-700">{c.name}</span>
              <button
                onClick={() => dismiss(c.id)}
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
