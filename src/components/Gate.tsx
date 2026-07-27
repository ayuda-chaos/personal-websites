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

/**
 * The Arrival — a film-ident entrance. A gold hairline draws itself, the
 * monogram rises, the name letterspaces open, and the three lines stand
 * inside a tall hairline door with the hearth-gold seam breathing at its
 * foot. Enter dollies the camera through the cloud corridor onto the
 * already-rising house — one continuous shot, not a cut.
 *
 * The sequence is pure CSS so it plays on first paint, before hydration;
 * reduced motion collapses it to a simple fade (globals.css neutralizes).
 */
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
    } catch {
      // A blocked storage API should never block the visit.
    }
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
        <div className="gate-rule" aria-hidden />
        <div className="gate-monogram" aria-label={NAME}>
          <span>A</span>
          <i aria-hidden />
          <span>T</span>
        </div>
        <p className="gate-wordmark" aria-hidden>{NAME}</p>

        <div className="gate-door">
          <p className="gate-lines">
            {GATE_LINES.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <button
            className="gate-enter-portal"
            type="button"
            onClick={enter}
            disabled={exiting}
            onPointerEnter={() => setGateDoorHover(true)}
            onPointerLeave={() => setGateDoorHover(false)}
            onFocus={() => setGateDoorHover(true)}
            onBlur={() => setGateDoorHover(false)}
          >
            <span>{exiting ? "Entering" : GATE_ENTER}</span>
            <svg aria-hidden viewBox="0 0 24 24" fill="none">
              <path d="M5 12h13M14 7l5 5-5 5" />
            </svg>
          </button>
          <i className="gate-door-seam" aria-hidden />
        </div>

        <p className="gate-meta">{GATE_META}</p>
      </div>
    </div>
  );
}
