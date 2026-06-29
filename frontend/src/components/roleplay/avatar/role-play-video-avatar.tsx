'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { SessionPhase } from '@/hooks/use-roleplay-session';

interface RolePlayVideoAvatarProps {
  phase: SessionPhase;
  characterName: string;
  gender?: 'male' | 'female';
}

const SPEAK_PHASES = new Set<SessionPhase>(['AI_SPEAKING']);

export function RolePlayVideoAvatar({ phase, characterName, gender = 'male' }: RolePlayVideoAvatarProps) {
  const speakRef = useRef<HTMLVideoElement>(null);
  const listenRef = useRef<HTMLVideoElement>(null);
  const [speakLoaded, setSpeakLoaded] = useState(false);
  const [listenLoaded, setListenLoaded] = useState(false);
  const prefersReducedMotion = useReducedMotion() ?? false;

  const isSpeaking = SPEAK_PHASES.has(phase);
  const isSpeakingRef = useRef(isSpeaking);
  const speakSrc = gender === 'female' ? '/avatars/female/f_speak.mp4' : '/avatars/male/ma_speak.mp4';
  const listenSrc = gender === 'female' ? '/avatars/female/f_listen.mp4' : '/avatars/male/m_listen.mp4';
  isSpeakingRef.current = isSpeaking;

  // Drive speak video
  useEffect(() => {
    const video = speakRef.current;
    if (!video || !speakLoaded || prefersReducedMotion) return;
    if (isSpeaking) {
      video.loop = true;
      video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [isSpeaking, speakLoaded, prefersReducedMotion]);

  // Drive listen video
  useEffect(() => {
    const video = listenRef.current;
    if (!video || !listenLoaded || prefersReducedMotion) return;
    if (!isSpeaking) {
      video.loop = true;
      video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [isSpeaking, listenLoaded, prefersReducedMotion]);

  // Pause on tab hide / resume on tab show
  useEffect(() => {
    function onChange() {
      if (document.hidden) {
        speakRef.current?.pause();
        listenRef.current?.pause();
      } else {
        if (isSpeakingRef.current) speakRef.current?.play().catch(() => {});
        else listenRef.current?.play().catch(() => {});
      }
    }
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    const speak = speakRef.current;
    const listen = listenRef.current;
    return () => { speak?.pause(); listen?.pause(); };
  }, []);

  return (
    <div className="relative h-full w-full" aria-label={`${characterName} AI avatar`}>

      {/* Listen video — visible when NOT AI speaking */}
      <video
        ref={listenRef}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
        style={{
          opacity: isSpeaking ? 0 : 1,
          transition: 'opacity 0.4s ease',
        }}
        onLoadedData={() => setListenLoaded(true)}
      >
        <source src={listenSrc} type="video/mp4" />
      </video>

      {/* Speak video — visible during AI_SPEAKING / AI_AUDIO_LOADING */}
      <video
        ref={speakRef}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
        style={{
          opacity: isSpeaking ? 1 : 0,
          transition: 'opacity 0.4s ease',
        }}
        onLoadedData={() => setSpeakLoaded(true)}
      >
        <source src={speakSrc} type="video/mp4" />
      </video>
    </div>
  );
}
