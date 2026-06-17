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
          className="group inline-flex items-center gap-2 rounded-md border border-neutral-200 bg-white px-3 py-1.5 font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50"
        >
          <action.icon className="size-3.5 text-neutral-500" />
          {action.label}
          <ArrowRight className="size-3 text-neutral-300 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ))}
    </div>
  );
}
