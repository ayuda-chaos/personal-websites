"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const TARGET_VOL = 0.3;
const FADE_MS = 2000;
const FADE_STEP = 50;

export function MusicToggle() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState(false);
  const fadeRef = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    const el = new Audio("/audio/ambient.mp3");
    el.loop = true;
    el.volume = 0;
    // ponytail: /audio/ambient.mp3 isn't in the repo yet — hide the toggle until it exists
    el.addEventListener("error", () => setMissing(true));
    audioRef.current = el;
    return () => {
      el.pause();
      el.src = "";
    };
  }, []);

  const fadeIn = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    clearInterval(fadeRef.current);
    el.play().catch(() => {});
    const step = TARGET_VOL / (FADE_MS / FADE_STEP);
    fadeRef.current = setInterval(() => {
      if (el.volume + step >= TARGET_VOL) {
        el.volume = TARGET_VOL;
        clearInterval(fadeRef.current);
      } else {
        el.volume += step;
      }
    }, FADE_STEP);
    setPlaying(true);
  }, []);

  const fadeOut = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    clearInterval(fadeRef.current);
    const step = el.volume / (1000 / FADE_STEP);
    fadeRef.current = setInterval(() => {
      if (el.volume - step <= 0) {
        el.volume = 0;
        el.pause();
        clearInterval(fadeRef.current);
      } else {
        el.volume -= step;
      }
    }, FADE_STEP);
    setPlaying(false);
  }, []);

  const toggle = useCallback(() => {
    if (playing) fadeOut();
    else fadeIn();
  }, [playing, fadeIn, fadeOut]);

  // Expose start method on the element for Gate to call
  useEffect(() => {
    if (missing) {
      delete (window as unknown as Record<string, unknown>).__startMusic;
      return;
    }
    (window as unknown as Record<string, () => void>).__startMusic = fadeIn;
    return () => {
      delete (window as unknown as Record<string, unknown>).__startMusic;
    };
  }, [fadeIn, missing]);

  if (missing) return null;

  return (
    <button
      onClick={toggle}
      aria-label={playing ? "Pause music" : "Play music"}
      className="gate-chrome pointer-events-auto fixed bottom-20 right-6 z-50 hidden rounded border border-border/60 bg-bg/70 px-3 py-2 text-[13px] text-ink-faint shadow-[0_0_12px_-4px_rgba(127,181,138,0.08)] backdrop-blur-sm transition-colors hover:text-ink-soft sm:block"
    >
      {playing ? "♪ on" : "♪ off"}
    </button>
  );
}
