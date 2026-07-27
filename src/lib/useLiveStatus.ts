"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { NOW } from "@/lib/content";

export type LiveStatus = {
  status: string;
  detail: string;
  updatedAt: string | null;
  source?: "notion" | "fallback";
};

const INITIAL: LiveStatus = { status: NOW.status, detail: NOW.detail, updatedAt: null, source: "fallback" };

/** Live status from /api/status (Notion-backed). Refetches every 60s and on tab refocus. */
export function useLiveStatus(): LiveStatus {
  const [live, setLive] = useState<LiveStatus>(INITIAL);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/status");
        if (!res.ok) return;
        const data = (await res.json()) as LiveStatus;
        if (alive && data?.status) setLive(data);
      } catch {
        /* keep last known */
      }
    };
    load();
    const id = setInterval(load, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return live;
}

// Module-cached tick so getSnapshot is stable between updates (required by
// useSyncExternalStore). Starts 0 on the client too: hydration must render
// the same static text the server sent (a Date.now() initial value made the
// live line hydrate-mismatch — caught 2026-07-16). The first real tick lands
// right after subscription, i.e. right after hydration.
const nowListeners = new Set<() => void>();
let nowTick = 0;
let nowInterval: ReturnType<typeof setInterval> | null = null;
function subscribeNow(cb: () => void) {
  nowListeners.add(cb);
  if (!nowInterval) {
    nowTick = Date.now();
    queueMicrotask(() => nowListeners.forEach((l) => l()));
    nowInterval = setInterval(() => {
      nowTick = Date.now();
      nowListeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    nowListeners.delete(cb);
    if (nowListeners.size === 0 && nowInterval) {
      clearInterval(nowInterval);
      nowInterval = null;
    }
  };
}

/** A ticking timestamp for relative-time labels — pure in render. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribeNow,
    () => nowTick,
    () => 0,
  );
}

/** "updated 12m ago" — null while unknown or when the data is static fallback. */
export function agoLabel(updatedAt: string | null, now: number): string | null {
  if (!updatedAt || !Number.isFinite(now) || now <= 0) return null;
  const parsedUpdatedAt = Date.parse(updatedAt);
  if (!Number.isFinite(parsedUpdatedAt)) return null;
  const mins = Math.max(0, Math.floor((now - parsedUpdatedAt) / 60_000));
  if (mins < 1) return "updated just now";
  if (mins < 60) return `updated ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `updated ${hours}h ago`;
  return `updated ${Math.floor(hours / 24)}d ago`;
}
