"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GATE_ENTER, GATE_LINES, GATE_META, NAME } from "@/lib/content";
import { setGateDoorHover } from "@/components/world/gateBridge";
import { useWorld } from "@/components/world/WorldProvider";

const SESSION_KEY = "gate-seen";
const noop = () => () => {};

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
    () => new URLSearchParams(window.location.search).has("intro") || !seenGate(),
    () => true,
  );
}

export function Gate() {
  const shouldShow = useGateShouldShow();
  const [dismissed, setDismissed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const finishTimer = useRef<number | null>(null);
  const world = useWorld();
  const { gatePhase, setGatePhase, tier } = world;
  const live = tier !== "off";

  useEffect(() => {
    if (shouldShow && !dismissed) {
      document.documentElement.classList.add("gate-pending");
      document.documentElement.classList.remove("gate-open");
      if (live && !exiting && gatePhase !== "pending") setGatePhase("pending");
      window.scrollTo(0, 0);
      return;
    }
    document.documentElement.classList.remove("gate-pending");
    document.documentElement.classList.add("gate-open");
  }, [dismissed, exiting, gatePhase, live, setGatePhase, shouldShow]);

  useEffect(
    () => () => {
      if (finishTimer.current !== null) window.clearTimeout(finishTimer.current);
    },
    [],
  );

  const enter = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    (window as unknown as Record<string, () => void>).__startMusic?.();
    if (live) setGatePhase("diving");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    finishTimer.current = window.setTimeout(() => {
      document.documentElement.classList.remove("gate-pending");
      document.documentElement.classList.add("gate-open");
      if (!live) setGatePhase("open");
      setDismissed(true);
    }, reduced || !live ? 180 : 2350);
  }, [exiting, live, setGatePhase]);

  if (!shouldShow || dismissed) return null;

  return (
    <div
      className={`gate-shell fixed inset-0 z-[70] flex items-center justify-center ${
        exiting ? "gate-shell-exiting" : ""
      } ${live ? "gate-live" : "gate-static"}`}
    >
      <div className="gate-vignette" aria-hidden />
      <div className="gate-interface">
        <i className="gate-rule" aria-hidden />
        <h1 className="gate-name">{NAME}</h1>
        <p className="gate-lines">
          {GATE_LINES.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        <button
          className="gate-enter"
          type="button"
          onClick={enter}
          disabled={exiting}
          onPointerEnter={() => setGateDoorHover(true)}
          onPointerLeave={() => setGateDoorHover(false)}
          onFocus={() => setGateDoorHover(true)}
          onBlur={() => setGateDoorHover(false)}
        >
          {exiting ? "Entering" : GATE_ENTER}
          <span aria-hidden>→</span>
        </button>
        <p className="gate-meta">{GATE_META}</p>
      </div>
    </div>
  );
}
