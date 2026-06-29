'use client';

import { RolePlayNav } from '@/components/roleplay/roleplay-nav';
import { SessionBuilderPage } from '@/components/roleplay/session-builder/session-builder-page';

export default function RolePlayBuilderPage() {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <RolePlayNav />
      <SessionBuilderPage />
    </div>
  );
}
