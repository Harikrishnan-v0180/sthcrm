"use client";

import { useRef, useState } from "react";
import { Maximize2, Play, Pause, Video } from "lucide-react";

function getYouTubeEmbedUrl(url: string): string | null {
  const watchMatch = url.match(/youtube\.com\/watch\?v=([^&]+)/);
  const shortMatch = url.match(/youtu\.be\/([^?]+)/);
  const embedMatch = url.match(/youtube\.com\/embed\/([^?&]+)/);
  const id =
    watchMatch?.[1] || shortMatch?.[1] || embedMatch?.[1];
  return id
    ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`
    : null;
}

function isYouTubeUrl(url: string) {
  return url.includes("youtube.com") || url.includes("youtu.be");
}

export function VideoPlayer({ src }: { src?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  if (!src) {
    return (
      <div className="flex flex-col items-center justify-center h-72 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 text-slate-400 select-none">
        <Video className="w-14 h-14 mb-4 opacity-30" />
        <p className="text-base font-semibold text-slate-500">
          3D Walkthrough Coming Soon
        </p>
        <p className="text-sm mt-1 text-slate-400">
          An immersive tour of this project will be available here.
        </p>
      </div>
    );
  }

  if (isYouTubeUrl(src)) {
    const embedUrl = getYouTubeEmbedUrl(src) ?? src;
    return (
      <div
        ref={containerRef}
        className="relative w-full rounded-2xl overflow-hidden shadow-lg bg-black"
        style={{ aspectRatio: "16/9" }}
      >
        <iframe
          src={embedUrl}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          title="3D Walkthrough"
        />
        <button
          onClick={() => containerRef.current?.requestFullscreen()}
          className="absolute top-3 right-3 bg-black/50 hover:bg-black/70 text-white p-2 rounded-lg transition-colors"
          aria-label="Enter fullscreen"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setPlaying(!playing);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full rounded-2xl overflow-hidden shadow-lg bg-black"
    >
      <video
        ref={videoRef}
        src={src}
        className="w-full"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 px-5 py-3 bg-gradient-to-t from-black/70 to-transparent">
        <button
          onClick={togglePlay}
          className="text-white hover:text-blue-300 transition-colors"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? (
            <Pause className="w-5 h-5" />
          ) : (
            <Play className="w-5 h-5" />
          )}
        </button>
        <button
          onClick={() => containerRef.current?.requestFullscreen()}
          className="ml-auto text-white hover:text-blue-300 transition-colors"
          aria-label="Enter fullscreen"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
