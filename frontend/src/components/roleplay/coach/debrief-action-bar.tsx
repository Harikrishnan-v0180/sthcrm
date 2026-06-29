'use client';

import {
  ArrowLeft, ArrowRight, Play, SkipForward, CheckSquare, Loader2, Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export type DebriefUIStep = 1 | 2 | 3 | 4;

interface DebriefActionBarProps {
  uiStep: DebriefUIStep;
  isCompleted: boolean;
  hasEvaluationData: boolean;
  /** True while the debrief hook is still loading the initial session data. */
  isDataLoading: boolean;
  /** True once the employee has submitted at least one reflection. */
  hasCoachInteraction: boolean;
  hasRetry: boolean;
  isCompleting: boolean;
  onBackToResults: () => void;
  onStartConversation: () => void;
  onBack: () => void;
  onContinueToRetry: () => void;
  onContinueToCompare: () => void;
  onSkipRetry: () => void;
  onComplete: () => void;
}

export function DebriefActionBar({
  uiStep,
  isCompleted,
  hasEvaluationData,
  isDataLoading,
  hasCoachInteraction,
  hasRetry,
  isCompleting,
  onBackToResults,
  onStartConversation,
  onBack,
  onContinueToRetry,
  onContinueToCompare,
  onSkipRetry,
  onComplete,
}: DebriefActionBarProps) {
  return (
    <div className="shrink-0 border-t border-neutral-100 bg-white px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">

        {/* ── Left button ── */}
        {uiStep === 1 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onBackToResults}
            className="text-neutral-500 hover:text-neutral-800"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Back to Results
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="text-neutral-500 hover:text-neutral-800"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            {uiStep === 2 && 'Review Performance'}
            {uiStep === 3 && 'Coach Conversation'}
            {uiStep === 4 && 'Retry & Improve'}
          </Button>
        )}

        {/* ── Right buttons ── */}
        <div className="flex items-center gap-2">

          {/* Step 1 ── Start or View */}
          {uiStep === 1 && (
            isCompleted ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onContinueToRetry}
                className="border-violet-200 text-violet-700 hover:bg-violet-50"
              >
                <Eye className="mr-1.5 size-4" />
                View Debrief
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={onStartConversation}
                disabled={!hasEvaluationData || isDataLoading}
                className="bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {isDataLoading ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Preparing…
                  </>
                ) : (
                  <>
                    <Play className="mr-1.5 size-4" />
                    Start Review Conversation
                    <ArrowRight className="ml-1.5 size-4" />
                  </>
                )}
              </Button>
            )
          )}

          {/* Step 2 ── Complete early or continue */}
          {uiStep === 2 && (
            <>
              {!isCompleted && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onComplete}
                  disabled={isCompleting}
                  className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                >
                  <CheckSquare className="mr-1.5 size-4" />
                  Complete Coaching
                </Button>
              )}
              <Button
                size="sm"
                onClick={onContinueToRetry}
                disabled={!hasCoachInteraction && !isCompleted}
                className="bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
                title={!hasCoachInteraction && !isCompleted ? 'Respond to the coach first' : undefined}
              >
                Continue to Retry
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </>
          )}

          {/* Step 3 ── Skip or continue */}
          {uiStep === 3 && (
            <>
              {!hasRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onSkipRetry}
                  className="text-neutral-400 hover:text-neutral-600"
                >
                  <SkipForward className="mr-1.5 size-4" />
                  Skip Retry
                </Button>
              )}
              <Button
                size="sm"
                onClick={onContinueToCompare}
                disabled={!hasRetry}
                className="bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
                title={!hasRetry ? 'Submit a retry response first' : undefined}
              >
                Compare & Learn
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </>
          )}

          {/* Step 4 ── Complete or back to results */}
          {uiStep === 4 && (
            isCompleted ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onBackToResults}
              >
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Results
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={onComplete}
                disabled={isCompleting}
                className="bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {isCompleting ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Completing…
                  </>
                ) : (
                  <>
                    <CheckSquare className="mr-1.5 size-4" />
                    Complete Coaching
                  </>
                )}
              </Button>
            )
          )}

        </div>
      </div>
    </div>
  );
}
