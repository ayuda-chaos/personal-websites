"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { NOW } from "@/lib/content";

export type LiveStatus = {
  status: string;
  detail: string;
  updatedAt: string | null;
};

const INITIAL: LiveStatus = { status: NOW.status, detail: NOW.detail, updatedAt: null };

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
// useSyncExternalStore); refreshed every 30s by the subscription.
let nowTick = typeof window !== "undefined" ? Date.now() : 0;
function subscribeNow(cb: () => void) {
  const id = setInterval(() => {
    nowTick = Date.now();
    cb();
  }, 30_000);
  return () => clearInterval(id);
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
  if (!updatedAt) return null;
  const mins = Math.max(0, Math.floor((now - Date.parse(updatedAt)) / 60_000));
  if (mins < 1) return "updated just now";
  if (mins < 60) return `updated ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `updated ${hours}h ago`;
  return `updated ${Math.floor(hours / 24)}d ago`;
}
