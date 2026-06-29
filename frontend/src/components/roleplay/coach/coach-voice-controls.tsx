'use client';

import {
  Mic, Volume2, Pause, Play, Square, RefreshCw, Send, Loader2, HelpCircle, ChevronDown,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { CoachDebriefState } from '@/lib/api/types';

interface CoachVoiceControlsProps {
  debriefState: CoachDebriefState;
  isListening: boolean;
  isCoachSpeaking: boolean;
  textInput: string;
  categoryNames?: string[];
  onTextChange: (text: string) => void;
  onSubmitText: () => void;
  onStartRetry: () => void;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
  onAskAboutScore?: (category: string) => void;
}

export function CoachVoiceControls({
  debriefState,
  isListening,
  isCoachSpeaking,
  textInput,
  categoryNames = [],
  onTextChange,
  onSubmitText,
  onStartRetry,
  onPause,
  onResume,
  onComplete,
  onAskAboutScore,
}: CoachVoiceControlsProps) {
  const [showTextInput, setShowTextInput] = useState(false);
  const [showScoreMenu, setShowScoreMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isActive = ['LISTENING', 'EMPLOYEE_SPEAKING'].includes(debriefState);
  const isRetryActive = ['RETRY_READY', 'RETRY_LISTENING'].includes(debriefState);
  const isAnalysing = ['ANALYSING', 'SCORING_RETRY'].includes(debriefState);
  const isPaused = debriefState === 'PAUSED';
  const isCompleted = debriefState === 'COMPLETED';
  const canAskScore = isActive && !!onAskAboutScore && categoryNames.length > 0;

  if (isCompleted) {
    return (
      <div className="flex items-center justify-center gap-3 border-t border-neutral-100 bg-white p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
          <Square className="size-4" />
          Coaching session completed
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-neutral-100 bg-white p-4">
      {/* Status row */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isCoachSpeaking && (
            <div className="flex items-center gap-1.5 text-xs text-violet-600">
              <Volume2 className="size-3.5 animate-pulse" />
              Coach speaking…
            </div>
          )}
          {isListening && !isCoachSpeaking && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600">
              <Mic className="size-3.5 animate-pulse" />
              {debriefState === 'RETRY_LISTENING' ? 'Speak your improved response…' : 'Listening…'}
            </div>
          )}
          {isAnalysing && (
            <div className="flex items-center gap-1.5 text-xs text-neutral-500">
              <Loader2 className="size-3.5 animate-spin" />
              Analysing…
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowTextInput(v => !v)}
          className="text-xs text-neutral-400 underline underline-offset-2 hover:text-neutral-600"
        >
          {showTextInput ? 'Use voice' : 'Type instead'}
        </button>
      </div>

      {/* Text fallback */}
      {showTextInput && (
        <div className="mb-3 flex gap-2">
          <input
            type="text"
            value={textInput}
            onChange={e => onTextChange(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && onSubmitText()}
            placeholder={isRetryActive ? 'Type your improved response…' : 'Type your response…'}
            className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
          <Button
            size="sm"
            disabled={!textInput.trim() || isAnalysing}
            onClick={onSubmitText}
            className="bg-violet-600 hover:bg-violet-700 text-white"
          >
            <Send className="size-4" />
          </Button>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {isRetryActive && (
          <Button
            size="sm"
            onClick={onStartRetry}
            disabled={debriefState === 'RETRY_LISTENING'}
            className="bg-violet-600 text-white hover:bg-violet-700"
          >
            <RefreshCw className="mr-1.5 size-4" />
            {debriefState === 'RETRY_LISTENING' ? 'Listening…' : 'Start Retry'}
          </Button>
        )}

        {/* Ask About My Score dropdown — only while the coach is listening */}
        {canAskScore && (
          <div className="relative" ref={menuRef}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowScoreMenu(v => !v)}
              className="border-violet-200 text-violet-700 hover:bg-violet-50"
            >
              <HelpCircle className="mr-1.5 size-3.5" />
              Ask About My Score
              <ChevronDown className={cn('ml-1 size-3 transition-transform', showScoreMenu && 'rotate-180')} />
            </Button>

            {showScoreMenu && (
              <div className="absolute bottom-full left-0 z-50 mb-1 w-56 overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-xl">
                <div className="border-b border-neutral-100 px-3 py-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Select category
                  </p>
                </div>
                {categoryNames.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setShowScoreMenu(false);
                      onAskAboutScore!(cat);
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-neutral-700 hover:bg-violet-50 hover:text-violet-700"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {isPaused ? (
          <Button size="sm" variant="outline" onClick={onResume}>
            <Play className="mr-1.5 size-4 text-emerald-600" />
            Resume
          </Button>
        ) : (
          /* Show Pause only when actively in a conversation turn */
          isActive && (
            <Button size="sm" variant="ghost" onClick={onPause}>
              <Pause className="mr-1.5 size-4" />
              Pause
            </Button>
          )
        )}

        {/* Always visible — user can complete at any point after the session starts */}
        <Button
          size="sm"
          variant="outline"
          onClick={onComplete}
          disabled={debriefState === 'COMPLETING'}
          className="ml-auto border-emerald-200 text-emerald-700 hover:bg-emerald-50"
        >
          <Square className="mr-1.5 size-4" />
          Complete Coaching
        </Button>
      </div>
    </div>
  );
}
