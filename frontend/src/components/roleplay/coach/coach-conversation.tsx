'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import type { DebriefTurnItem, CoachDebriefState } from '@/lib/api/types';
import { CoachMessage } from './coach-message';

interface CoachConversationProps {
  turns: DebriefTurnItem[];
  debriefState: CoachDebriefState;
  partialTranscript: string;
  onReplay?: (text: string) => void;
}

const STATE_LABEL: Partial<Record<CoachDebriefState, string>> = {
  COACH_SPEAKING: 'Coach is speaking…',
  LISTENING: 'Listening for your response…',
  EMPLOYEE_SPEAKING: 'Processing your response…',
  ANALYSING: 'Analysing your reflection…',
  RETRY_LISTENING: 'Listening for your improved response…',
  SCORING_RETRY: 'Scoring your improved response…',
  COMPLETING: 'Completing your coaching session…',
};

export function CoachConversation({
  turns,
  debriefState,
  partialTranscript,
  onReplay,
}: CoachConversationProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  // Tracks whether the user is near the bottom (ref avoids re-render on every scroll tick)
  const nearBottomRef = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 80;
    nearBottomRef.current = near;
    setShowScrollDown(!near);
  }, []);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Auto-scroll only when user is already near the bottom
  useEffect(() => {
    if (nearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [turns, partialTranscript]);

  const isProcessing = ['ANALYSING', 'SCORING_RETRY', 'COMPLETING'].includes(debriefState);
  const statusLabel = STATE_LABEL[debriefState];

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="relative min-h-0 flex-1 overflow-y-auto"
    >
      <div className="flex flex-col gap-4 p-4">
        {turns.map((turn) => (
          <CoachMessage key={turn.id} turn={turn} onReplay={onReplay} />
        ))}

        {/* Partial transcript */}
        {partialTranscript && (
          <div className="flex justify-end gap-3">
            <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-violet-100 px-4 py-2.5 text-sm text-violet-700 italic">
              {partialTranscript}…
            </div>
          </div>
        )}

        {/* Status indicator */}
        {statusLabel && (
          <div className="flex items-center justify-center gap-2 py-2 text-xs text-neutral-400">
            {isProcessing && <Loader2 className="size-3.5 animate-spin" />}
            <span>{statusLabel}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-bottom FAB — appears when user has scrolled up */}
      {showScrollDown && (
        <button
          onClick={scrollToBottom}
          aria-label="Scroll to latest message"
          className="absolute bottom-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg transition-all hover:bg-violet-700 active:scale-95"
        >
          <ChevronDown className="size-4" />
        </button>
      )}
    </div>
  );
}
