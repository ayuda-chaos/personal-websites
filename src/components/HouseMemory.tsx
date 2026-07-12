"use client";

import { useEffect, useSyncExternalStore } from "react";
import { HOUSE_MEMORY } from "@/lib/content";
import { useWeather } from "@/lib/useWeather";

/**
 * The house remembers returning visitors — in their own browser, nowhere
 * else. localStorage only; a first visit renders nothing. The wrapper height
 * is reserved either way so the hero never shifts when the line exists.
 * Line grammar matches the meta row above it: soft clauses, dot-separated.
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

// Composed once per page load (module cache keeps it stable across the hub
// router's remounts) — reads the record as it stood BEFORE this visit's bump.
const noop = () => () => {};
let cachedLine: string | null | undefined;
function lineSnapshot(): string | null {
  if (cachedLine === undefined) {
    const prev = read();
    if (prev && prev.n >= 1) {
      const parts = [HOUSE_MEMORY.back];
      const clause = prev.w ? HOUSE_MEMORY.weather[prev.w] : undefined;
      if (clause) parts.push(clause);
      parts.push(HOUSE_MEMORY.keep);
      cachedLine = parts.join(" · ");
    } else {
      cachedLine = null;
    }
  }
  return cachedLine;
}

export function HouseMemory() {
  const line = useSyncExternalStore(noop, lineSnapshot, () => null);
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
    const cur = read();
    if (cur) write({ ...cur, w: weather.description });
  }, [weather.description]);

  return (
    <div className="mt-3 h-[24px]">
      {line && <p className="memory-in t-label italic">{line}</p>}
    </div>
  );
}
