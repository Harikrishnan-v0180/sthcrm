'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { KbChatTab } from './kb-chat-tab';

interface KbChatDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName?: string;
}

export function KbChatDrawer({ open, onOpenChange, projectId, projectName }: KbChatDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Knowledge Base</SheetTitle>
          <SheetDescription>
            Ask questions about {projectName ?? 'the project'} documents
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex-1 overflow-hidden">
          <KbChatTab projectId={projectId} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
