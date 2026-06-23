'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { AvatarGender, CustomerEmotion } from '@/lib/api/types';
import type { SessionPhase } from '@/hooks/use-roleplay-session';
import { RolePlayAvatar } from '@/components/roleplay/avatar/role-play-avatar';
import { VoiceWaveform } from '@/components/roleplay/voice-waveform';

interface AvatarStageProps {
  gender: AvatarGender;
  phase: SessionPhase;
  emotion: CustomerEmotion | null;
  characterName: string;
  voiceActive?: boolean;
  className?: string;
}

type GlowConfig = { color: string; border: string };

const PHASE_GLOW: Partial<Record<SessionPhase, GlowConfig>> = {
  LISTENING:         { color: 'rgba(34,211,238,0.18)',  border: 'rgba(34,211,238,0.40)' },
  EMPLOYEE_SPEAKING: { color: 'rgba(34,211,238,0.25)',  border: 'rgba(34,211,238,0.55)' },
  STT_PROCESSING:    { color: 'rgba(34,211,238,0.15)',  border: 'rgba(34,211,238,0.35)' },
  AI_SPEAKING:       { color: 'rgba(139,92,246,0.22)',  border: 'rgba(139,92,246,0.50)' },
  AI_AUDIO_LOADING:  { color: 'rgba(139,92,246,0.14)',  border: 'rgba(139,92,246,0.30)' },
  AI_GENERATING:     { color: 'rgba(168,85,247,0.18)',  border: 'rgba(168,85,247,0.38)' },
  INITIALISING:      { color: 'rgba(139,92,246,0.12)',  border: 'rgba(139,92,246,0.25)' },
};

const STATUS_LABEL: Partial<Record<SessionPhase, string>> = {
  CREATED:           'Ready',
  INITIALISING:      'Starting…',
  AI_AUDIO_LOADING:  'Loading audio…',
  AI_SPEAKING:       'AI customer is speaking',
  LISTENING:         'Listening to you',
  EMPLOYEE_SPEAKING: 'You are speaking',
  STT_PROCESSING:    'Transcribing…',
  AI_GENERATING:     'Preparing a response',
  RECOVERABLE_ERROR: 'Error',
  PAUSED:            'Session paused',
  COMPLETING:        'Completing…',
  COMPLETED:         'Session complete',
  FAILED:            'Error',
};

const BADGE_CLASS: Partial<Record<SessionPhase, string>> = {
  AI_SPEAKING:       'bg-rp-violet/20 text-rp-violet',
  AI_AUDIO_LOADING:  'bg-rp-violet/15 text-rp-violet',
  AI_GENERATING:     'bg-rp-glow/20 text-rp-glow',
  LISTENING:         'bg-rp-cyan/20 text-rp-cyan',
  EMPLOYEE_SPEAKING: 'bg-rp-cyan/20 text-rp-cyan',
  STT_PROCESSING:    'bg-rp-cyan/15 text-rp-cyan',
};

const EMOTION_LABELS: Record<CustomerEmotion, string> = {
  NEUTRAL: 'Neutral',
  CURIOUS: 'Curious',
  INTERESTED: 'Interested',
  EXCITED: 'Excited',
  SKEPTICAL: 'Skeptical',
  FRUSTRATED: 'Frustrated',
  HESITANT: 'Hesitant',
  CONVINCED: 'Convinced',
  IMPATIENT: 'Impatient',
  SATISFIED: 'Satisfied',
};

export function AvatarStage({
  gender,
  phase,
  emotion,
  characterName,
  voiceActive = false,
  className,
}: AvatarStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const glow = PHASE_GLOW[phase];
  const statusLabel = STATUS_LABEL[phase] ?? 'Waiting…';
  const badgeClass = BADGE_CLASS[phase] ?? 'bg-white/10 text-rp-muted';

  const isAiTalking = phase === 'AI_SPEAKING' || phase === 'AI_AUDIO_LOADING';
  const isEmployeeTalking = phase === 'LISTENING' || phase === 'EMPLOYEE_SPEAKING';

  return (
    <div
      className={cn(
        'relative isolate flex flex-col overflow-hidden rounded-2xl border border-white/[0.07]',
        'bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(139,92,246,0.28),transparent_55%),linear-gradient(180deg,#15112a_0%,#070914_100%)]',
        'shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]',
        className,
      )}
    >
      {/* State-based ambient glow */}
      <AnimatePresence>
        {glow && !prefersReducedMotion && (
          <motion.div
            key={phase}
            className="pointer-events-none absolute inset-0 z-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{
              background: `radial-gradient(ellipse 70% 55% at 50% 25%, ${glow.color} 0%, transparent 70%)`,
            }}
          />
        )}
      </AnimatePresence>

      {/* Soft purple halo behind character */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/3 z-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40"
        style={{
          background: 'radial-gradient(circle, rgba(139,92,246,0.35) 0%, transparent 70%)',
          filter: 'blur(32px)',
        }}
      />

      {/* Character */}
      <div className="relative z-[2] flex-1">
        <RolePlayAvatar
          gender={gender}
          phase={phase}
          emotion={null}
          characterName={characterName}
        />
      </div>

      {/* Floor shadow */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-16 z-[1] mx-auto h-6 w-2/3 rounded-full"
        style={{
          background:
            'radial-gradient(ellipse 100% 100% at 50% 100%, rgba(0,0,0,0.55) 0%, transparent 100%)',
          filter: 'blur(10px)',
        }}
      />

      {/* Bottom overlay — name, status badge, waveform, emotion */}
      <div className="relative z-[3] flex flex-col items-center gap-1.5 bg-gradient-to-t from-black/40 to-transparent px-3 pb-4 pt-3">
        {glow && (
          <div
            className="mb-1 h-px w-16 rounded-full opacity-50"
            style={{
              background: `linear-gradient(90deg, transparent, ${glow.border}, transparent)`,
            }}
          />
        )}

        <p className="text-xs font-semibold tracking-wide text-rp-text">{characterName}</p>

        <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-medium', badgeClass)}>
          {statusLabel}
        </span>

        {!prefersReducedMotion && (isAiTalking || isEmployeeTalking) && (
          <VoiceWaveform
            isActive={isAiTalking || voiceActive}
            variant={isAiTalking ? 'ai' : 'employee'}
            className="mt-0.5"
          />
        )}

        {emotion && (
          <span className="text-[10px] text-rp-muted/70">
            Feeling: {EMOTION_LABELS[emotion]}
          </span>
        )}
      </div>
    </div>
  );
}
