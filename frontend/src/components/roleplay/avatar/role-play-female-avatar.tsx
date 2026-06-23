'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { SessionPhase } from '@/hooks/use-roleplay-session';

interface RolePlayFemaleAvatarProps {
  phase: SessionPhase;
  characterName: string;
}

const AI_PHASES = new Set<SessionPhase>(['AI_SPEAKING', 'AI_AUDIO_LOADING']);

export function RolePlayFemaleAvatar({ phase, characterName }: RolePlayFemaleAvatarProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const shouldPlayRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const prefersReducedMotion = useReducedMotion() ?? false;

  const shouldPlay = AI_PHASES.has(phase) && !prefersReducedMotion && !videoError;
  shouldPlayRef.current = shouldPlay;

  // Drive play/pause from phase
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !loaded) return;
    if (shouldPlay) {
      video.loop = true;
      video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [shouldPlay, loaded]);

  // Pause when browser tab is hidden
  useEffect(() => {
    function onChange() {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else if (shouldPlayRef.current) {
        video.play().catch(() => {});
      }
    }
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  // Stop on unmount
  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
    };
  }, []);

  if (prefersReducedMotion) {
    return (
      <div className="relative h-full w-full flex items-end justify-center bg-gradient-to-b from-violet-950 to-slate-900">
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-violet-300 text-sm font-medium">{characterName}</span>
        </div>
      </div>
    );
  }

  if (videoError) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-violet-950 to-slate-900">
        <div className="absolute inset-x-0 bottom-3 flex justify-center">
          <span className="rounded-full bg-violet-900/70 px-3 py-0.5 text-xs text-violet-200">
            {characterName} &mdash; Animation unavailable
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <video
        ref={videoRef}
        muted
        playsInline
        preload="auto"
        aria-label={`${characterName} animated AI customer`}
        className="h-full w-full object-contain object-bottom"
        onLoadedData={() => setLoaded(true)}
        onError={() => setVideoError(true)}
      >
        <source src="/avatars/female/female-speaking.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
