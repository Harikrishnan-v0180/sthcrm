'use client';

import Link from 'next/link';
import { FileText, Phone, Upload, Megaphone, ArrowRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface QuickAction {
  label: string;
  href: string;
  icon: LucideIcon;
}

const actions: QuickAction[] = [
  { label: 'Reports', href: '/reports', icon: FileText },
  { label: 'Calls', href: '/calls', icon: Phone },
  { label: 'Upload Leads', href: '/leads', icon: Upload },
  { label: 'Campaigns', href: '/admin/campaigns', icon: Megaphone },
];

/**
 * Compact action strip. Replaced the four pastel chips with a single calm
 * row of icon + label links — they don't need to compete with the KPIs
 * above them.
 */
export function QuickAccess() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {actions.map((action) => (
        <Link
          key={action.label}
          href={action.href}
          className="group inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
        >
          <action.icon className="size-3.5 text-slate-400 transition-colors group-hover:text-indigo-500" />
          {action.label}
          <ArrowRight className="size-3 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-400" />
        </Link>
      ))}
    </div>
  );
}
