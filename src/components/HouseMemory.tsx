"use client";

import { useEffect } from "react";
import { useWeather } from "@/lib/useWeather";

/**
 * The house remembers returning visitors — in their own browser, nowhere
 * else. Since 2026-07-23 v11 (owner: delete the whisper + garden lines) this
 * renders NOTHING — it is the invisible bookkeeper whose record feeds the
 * sanctuary's lamp count (one butter lamp per visit, v35 — it was the
 * garden's flowers) and the open house's "you were here
 * last time" callout (v34; it was the retired foyer's). Keep it mounted; the
 * effects are load-bearing.
 */

const KEY = "house-memory";
const COUNTED = "house-visit-counted"; // one bump per session, reloads don't inflate

type Kept = { n: number; t: string; w?: string };

function read(): Kept | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Kept) : null;
  } catch {
    return null;
  }
}

function write(next: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked — the house simply doesn't remember
  }
}

export function HouseMemory() {
  const weather = useWeather();

  useEffect(() => {
    try {
      if (!sessionStorage.getItem(COUNTED)) {
        sessionStorage.setItem(COUNTED, "1");
        const prev = read();
        write({ n: (prev?.n ?? 0) + 1, t: new Date().toISOString(), w: prev?.w });
      }
    } catch {
      // no sessionStorage → no counting; nothing breaks
    }
  }, []);

  // keep the freshest sky with the record, so the next visit can mention it
  useEffect(() => {
    if (!weather.description || weather.description === "dallas") return;
    try {
      // a ?wx/?night preview is a costume, not the real sky — don't remember it
      const q = new URLSearchParams(window.location.search);
      if (q.has("wx") || q.has("night")) return;
    } catch {
      /* keep going with the real sky */
    }
    const cur = read();
    if (cur) write({ ...cur, w: weather.description });
  }, [weather.description]);

  return null;
}
