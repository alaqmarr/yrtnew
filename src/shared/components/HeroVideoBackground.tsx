"use client";

import { useState, useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";

interface HeroVideoBackgroundProps {
  videos?: string[];
  poster?: string;
}

const DEFAULT_HLS_PLAYLIST = "/videos/hero/master.m3u8";
const DEFAULT_POSTER = "/videos/hero/poster.webp";

export default function HeroVideoBackground({
  videos = [],
  poster = DEFAULT_POSTER,
}: HeroVideoBackgroundProps) {
  const customPlaylist = (videos?.filter((v) => Boolean(v?.trim())) || []).slice(0, 5);
  const useLocalHls = customPlaylist.length === 0;
  const playlist = useLocalHls ? [DEFAULT_HLS_PLAYLIST] : customPlaylist;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [skipVideo, setSkipVideo] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsInstanceRef = useRef<{ destroy: () => void } | null>(null);

  // Detect prefers-reduced-motion or Save-Data on client mount
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } })
      ?.connection;
    if (reduced || conn?.saveData) {
      setSkipVideo(true);
      setIsPaused(true);
    }
  }, []);

  // Keep activeIndex in bounds
  useEffect(() => {
    if (activeIndex >= playlist.length) {
      setActiveIndex(0);
    }
  }, [playlist.length, activeIndex]);

  // Mount either HLS stream (.m3u8) or direct MP4 URL on the single active <video>
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || skipVideo) return;

    const currentSrc = playlist[activeIndex] || DEFAULT_HLS_PLAYLIST;
    let cancelled = false;

    if (hlsInstanceRef.current) {
      hlsInstanceRef.current.destroy();
      hlsInstanceRef.current = null;
    }

    const playSafe = () => {
      if (!isPaused && !cancelled) {
        videoEl.play().catch(() => {});
      }
    };

    if (currentSrc.endsWith(".m3u8")) {
      if (videoEl.canPlayType("application/vnd.apple.mpegurl")) {
        videoEl.src = currentSrc;
        playSafe();
      } else {
        import("hls.js")
          .then(({ default: Hls }) => {
            if (cancelled) return;
            if (Hls.isSupported()) {
              const hls = new Hls({
                maxBufferLength: 6,
                maxMaxBufferLength: 10,
                startLevel: -1,
                enableWorker: true,
              });
              hls.loadSource(currentSrc);
              hls.attachMedia(videoEl);
              hls.on(Hls.Events.MANIFEST_PARSED, playSafe);
              hlsInstanceRef.current = hls;
            }
          })
          .catch(() => {});
      }
    } else {
      videoEl.src = currentSrc;
      playSafe();
    }

    return () => {
      cancelled = true;
      if (hlsInstanceRef.current) {
        hlsInstanceRef.current.destroy();
        hlsInstanceRef.current = null;
      }
    };
  }, [activeIndex, playlist, skipVideo, isPaused]);

  // Pause automatically when hero scrolls outside viewport
  useEffect(() => {
    const el = containerRef.current;
    const videoEl = videoRef.current;
    if (!el || !videoEl || skipVideo || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && !isPaused) {
          videoEl.play().catch(() => {});
        } else {
          videoEl.pause();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isPaused, skipVideo]);

  const togglePlayback = () => {
    const videoEl = videoRef.current;
    if (skipVideo) {
      setSkipVideo(false);
      setIsPaused(false);
      return;
    }
    if (isPaused) {
      setIsPaused(false);
      videoEl?.play().catch(() => {});
    } else {
      setIsPaused(true);
      videoEl?.pause();
    }
  };

  const handleVideoEnded = () => {
    if (playlist.length > 1) {
      setActiveIndex((prev) => (prev + 1) % playlist.length);
    }
  };

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-0 overflow-hidden bg-amber-950"
    >
      {/* Crisp local WebP poster visible immediately as LCP */}
      <img
        src={poster}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      {!skipVideo && (
        <video
          ref={videoRef}
          autoPlay={!isPaused}
          loop={playlist.length === 1}
          muted
          playsInline
          preload={useLocalHls ? "auto" : "metadata"}
          poster={poster}
          onEnded={handleVideoEnded}
          onError={() => {
            if (playlist.length > 1) {
              setActiveIndex((prev) => (prev + 1) % playlist.length);
            }
          }}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
      )}

      {/* Accessible Pause / Play toggle */}
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={isPaused ? "Play background video" : "Pause background video"}
        className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-slate-950/60 hover:bg-slate-950/80 text-white border border-white/25 transition-colors cursor-pointer"
      >
        {isPaused ? (
          <>
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Play</span>
          </>
        ) : (
          <>
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pause</span>
          </>
        )}
      </button>
    </div>
  );
}
