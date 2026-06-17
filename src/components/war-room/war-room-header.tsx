'use client';

import { useState, useEffect } from 'react';
import { Maximize, Minimize } from 'lucide-react';

export function WarRoomHeader() {
  const [time, setTime] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    function tick() {
      setTime(
        new Date().toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }),
      );
    }
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(!!document.fullscreenElement);
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }

  return (
    <header className="flex items-center justify-between border-b border-neutral-800 px-8 py-4">
      <div className="flex items-center gap-3">
        <img
          src="/brand/sth-icon.jpg"
          alt="Sri Tirumala Housing"
          className="size-9 shrink-0 rounded-md bg-white object-contain"
        />
        <h1 className="font-display text-xl font-semibold tracking-tight text-white">
          STH-CRM War Room
        </h1>
      </div>

      <div className="flex items-center gap-6">
        {/* LIVE indicator */}
        <div className="flex items-center gap-2">
          <span className="relative flex size-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-green-500" />
          </span>
          <span className="text-sm font-medium text-green-400">LIVE</span>
        </div>

        {/* Clock */}
        <span className="font-mono text-lg tabular-nums text-neutral-300">{time} IST</span>

        {/* Fullscreen toggle */}
        <button
          onClick={toggleFullscreen}
          className="rounded-md p-2 text-neutral-400 hover:bg-neutral-800 hover:text-white"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
        </button>
      </div>
    </header>
  );
}
