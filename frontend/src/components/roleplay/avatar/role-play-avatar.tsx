'use client';

import type { AvatarGender, CustomerEmotion } from '@/lib/api/types';
import type { SessionPhase } from '@/hooks/use-roleplay-session';
import { RolePlayVideoAvatar } from './role-play-video-avatar';
import { RolePlayFemaleAvatar } from './role-play-female-avatar';

interface RolePlayAvatarProps {
  gender: AvatarGender;
  phase: SessionPhase;
  emotion: CustomerEmotion | null;
  characterName: string;
}

const EMOTION_LABELS: Record<CustomerEmotion, string> = {
  NEUTRAL: 'Neutral',
  CURIOUS: 'Curious',
  INTERESTED: 'Interested',
  EXCITED: 'Excited!',
  SKEPTICAL: 'Skeptical',
  FRUSTRATED: 'Frustrated',
  HESITANT: 'Hesitant',
  CONVINCED: 'Convinced',
  IMPATIENT: 'Impatient',
  SATISFIED: 'Satisfied',
};

const EMOTION_COLORS: Record<CustomerEmotion, string> = {
  NEUTRAL: 'text-slate-400',
  CURIOUS: 'text-sky-400',
  INTERESTED: 'text-blue-400',
  EXCITED: 'text-emerald-400',
  SKEPTICAL: 'text-amber-400',
  FRUSTRATED: 'text-red-400',
  HESITANT: 'text-orange-400',
  CONVINCED: 'text-green-400',
  IMPATIENT: 'text-red-300',
  SATISFIED: 'text-teal-400',
};

export function RolePlayAvatar({ gender, phase, emotion, characterName }: RolePlayAvatarProps) {
  return (
    <div className="flex h-full w-full flex-col">
      {/* Video fills all available height */}
      <div className="relative min-h-0 flex-1">
        {gender === 'MALE' ? (
          <RolePlayVideoAvatar phase={phase} characterName={characterName} />
        ) : (
          <RolePlayFemaleAvatar phase={phase} characterName={characterName} />
        )}
      </div>

      {emotion && (
        <div className={`flex-shrink-0 py-1 text-center text-xs font-medium ${EMOTION_COLORS[emotion]}`}>
          Feeling: {EMOTION_LABELS[emotion]}
        </div>
      )}
    </div>
  );
}
