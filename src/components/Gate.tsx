"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GATE_LINES, GATE_ENTER } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";

const SESSION_KEY = "gate-seen";
const noop = () => () => {};

// sessionStorage access THROWS when the browser blocks all storage
// (Chrome "block all cookies" → SecurityError) — never let that crash
// the tree or wedge the gate.
function seenGate() {
  try {
    return !!sessionStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
}

function useGateShouldShow() {
  return useSyncExternalStore(
    noop,
    () => !seenGate(),
    () => true,
  );
}

export function Gate() {
  const shouldShow = useGateShouldShow();
  const [dismissed, setDismissed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const world = useWorld();
  // The canvas field shows through the gate only when the world runs.
  const live = world.tier !== "off";

  useEffect(() => {
    if (shouldShow) {
      document.documentElement.classList.add("gate-pending");
    } else {
      document.documentElement.classList.remove("gate-pending");
      document.documentElement.classList.add("gate-open");
    }
  }, [shouldShow]);

  // Tell the world the gate is up, and hold the reader at the entrance —
  // `.gate-pending { overflow: hidden }` locks scroll; this resets position.
  useEffect(() => {
    if (!shouldShow || dismissed || !live) return;
    world.setGatePhase("pending");
    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, dismissed, live]);

  const enter = useCallback(() => {
    setExiting(true);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // storage blocked — still open the gate for this visit
    }
    (window as unknown as Record<string, () => void>).__startMusic?.();
    if (live) world.setGatePhase("diving");

    // Idempotent — reached via animationend, the timeout fallback, or directly.
    // Whatever happens, the page must unlock.
    const finish = () => {
      document.documentElement.classList.remove("gate-pending");
      document.documentElement.classList.add("gate-open");
      setDismissed(true);
    };

    const el = overlayRef.current;
    if (!el) {
      finish();
      return;
    }
    // With the world running, the HTML exit rides the camera dive.
    const delay = live ? "0.45s" : "0s";
    el.style.animation = `gate-exit 1.2s cubic-bezier(0.33, 1, 0.68, 1) ${delay} forwards`;
    el.addEventListener("animationend", finish, { once: true });
    // safety net if the animation is skipped or interrupted
    window.setTimeout(finish, 2200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  useEffect(() => {
    if (shouldShow && !dismissed && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const el = overlayRef.current;
      if (el) {
        el.getAnimations().forEach((a) => a.finish());
        el.querySelectorAll("[class*=gate-line],[class*=gate-enter]").forEach((c) =>
          (c as HTMLElement).getAnimations().forEach((a) => a.finish()),
        );
      }
    }
  }, [shouldShow, dismissed]);

  if (!shouldShow || dismissed) return null;

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center ${
        live ? "gate-live" : "bg-bg"
      }`}
    >
      {/* the dark opening the clouds frame — keeps the words legible */}
      {live && (
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_52%_58%_at_center,rgba(14,11,9,0.9),rgba(14,11,9,0.5)_55%,transparent_78%)]"
        />
      )}
      <div className="relative flex flex-col items-center gap-1 px-6 text-center">
        {GATE_LINES.map((line, i) => (
          <span
            key={i}
            className={`gate-line gate-line-${i + 1} font-display text-[28px] font-light leading-[1.3] tracking-[-0.02em] text-ink opacity-0 sm:text-[48px] lg:text-[64px]`}
          >
            {line}
          </span>
        ))}
      </div>

      <button
        onClick={enter}
        disabled={exiting}
        className="gate-enter relative mt-14 rounded border border-border/60 px-8 py-3 t-label text-ink-soft opacity-0 transition-colors hover:border-accent hover:text-accent disabled:pointer-events-none"
      >
        {GATE_ENTER}
      </button>
    </div>
  );
}
