"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GATE_ENTER, GATE_LINES, GATE_META } from "@/lib/content";
import { setGateDoorHover, setGateStage } from "@/components/world/gateBridge";
import { useWorld } from "@/components/world/WorldProvider";
import {
  GATE_ARM_TIMEOUT_MS,
  GATE_BOOT_WATCHDOG_MS,
  GATE_DISMISS_MS,
} from "@/components/world/constants";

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
  const stageRef = useRef<HTMLDivElement>(null);
  const world = useWorld();
  const { gatePhase, setGatePhase, tier, gateReady, degrade } = world;
  const hasWebGL = tier !== "off";
  const live = hasWebGL && world.gateReady;

  // measure the DOM stage interval so the modeled door lands inside it —
  // viewport fractions, refreshed on resize/scroll of the shell
  useEffect(() => {
    if (!shouldShow || dismissed) return;
    const stage = stageRef.current;
    if (!stage) return;
    const shell = stage.closest(".gate-shell");
    const measure = () => {
      const r = stage.getBoundingClientRect();
      const height = Math.max(window.innerHeight, 1);
      const doorHeight = Math.min(r.height * 0.9, r.width * 0.95, 480);
      setGateStage(
        (r.left + r.width / 2) / Math.max(window.innerWidth, 1),
        (r.top + r.height / 2) / height,
        doorHeight / height,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener("resize", measure);
    shell?.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      shell?.removeEventListener("scroll", measure);
    };
  }, [shouldShow, dismissed]);

  useEffect(() => {
    if (shouldShow && !dismissed) {
      document.documentElement.classList.add("gate-pending");
      document.documentElement.classList.remove("gate-open");
      if (hasWebGL && !exiting && gatePhase !== "pending") {
        world.arrive.set(0); // re-condense on replay (?intro)
        setGatePhase("pending");
      }
      window.scrollTo(0, 0);
      return;
    }
    document.documentElement.classList.remove("gate-pending");
    document.documentElement.classList.add("gate-open");
  }, [dismissed, exiting, gatePhase, hasWebGL, setGatePhase, shouldShow, world.arrive]);

  useEffect(
    () => () => {
      if (finishTimer.current !== null) window.clearTimeout(finishTimer.current);
    },
    [],
  );

  // The wait contract (omswami's `body.wait`): the door only opens onto a
  // world that has painted AND compiled — the Enter key rises in when the
  // estate is real behind it. revealReady is the held version of that flag:
  // the engine can finish early, the reveal still gets its measured beat.
  // The ceiling is the engineering: a slow network arms the door anyway
  // rather than trapping a visitor on the doorstep.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!shouldShow || dismissed || timedOut || !hasWebGL || world.revealReady) return;
    const t = window.setTimeout(() => setTimedOut(true), GATE_ARM_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [dismissed, hasWebGL, shouldShow, timedOut, world.revealReady]);
  // tierReady: don't arm on the pre-upgrade "off" guess — Enter pressed in
  // that window would skip the dive the world is still booting for
  const armed = world.tierReady && (!hasWebGL || world.revealReady || timedOut);

  // Boot watchdog: the canvas has GATE_BOOT_WATCHDOG_MS to reach a painted
  // frame; a wedged GPU/context degrades to the CSS threshold, which is a
  // complete entrance on its own.
  useEffect(() => {
    if (!shouldShow || dismissed || !hasWebGL || gateReady) return;
    const t = window.setTimeout(degrade, GATE_BOOT_WATCHDOG_MS);
    return () => window.clearTimeout(t);
  }, [dismissed, hasWebGL, shouldShow, gateReady, degrade]);

  const enter = useCallback(() => {
    if (exiting || !armed) return;
    setExiting(true);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (window as unknown as Record<string, () => void>).__startMusic?.();
    if (live && !reduced) setGatePhase("diving");
    else setGatePhase("open");

    finishTimer.current = window.setTimeout(() => {
      document.documentElement.classList.remove("gate-pending");
      document.documentElement.classList.add("gate-open");
      setDismissed(true);
    }, reduced ? 80 : !live ? 320 : GATE_DISMISS_MS);
  }, [armed, exiting, live, setGatePhase]);

  // Skipping is independent of GPU readiness and the cinematic timeline.
  const skip = useCallback(() => {
    if (finishTimer.current !== null) window.clearTimeout(finishTimer.current);
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch {}
    setGateDoorHover(false);
    world.arrive.set(1);
    world.dive.set(0);
    setGatePhase("open");
    setDismissed(true);
    document.documentElement.classList.remove("gate-pending");
    document.documentElement.classList.add("gate-open", "gate-skipped");
    requestAnimationFrame(() => {
      const main = document.querySelector("main");
      main?.setAttribute("tabindex", "-1");
      main?.focus({ preventScroll: true });
    });
  }, [setGatePhase, world.arrive, world.dive]);

  // "press Enter to enter" — the door answers the keyboard, not just the click
  useEffect(() => {
    if (!shouldShow || dismissed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); skip(); return; }
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, select")) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shouldShow, dismissed, enter, skip]);

  if (!shouldShow || dismissed) return null;

  return (
    <>
      <button className="gate-skip" type="button" onClick={skip}>
        Skip intro <span aria-hidden>↗</span>
      </button>
    <div
      data-lenis-prevent
      className={`gate-shell fixed inset-0 z-[70] ${
        exiting ? "gate-shell-exiting" : ""
      } ${armed ? "gate-armed" : ""} ${live ? "gate-live" : "gate-static"}`}
    >
      <div className="gate-vignette" aria-hidden />
      <div className="gate-interface">
        <div className="gate-register" aria-hidden>
          <span>Portfolio / private estate</span>
          <span>Seven rooms · one living world</span>
        </div>
        <header className="gate-copy">
          <i className="gate-rule" aria-hidden />
          <p className="gate-lines">
            {GATE_LINES.map((line) => (
              <span className="gate-line" key={line}>
                <i>{line}</i>
              </span>
            ))}
          </p>
        </header>
        <div ref={stageRef} className="gate-stage" aria-hidden>
          <div className="gate-static-threshold">
            <span />
          </div>
        </div>
        <div className="gate-actions">
          <div
            className={`gate-load-state ${world.revealReady ? "is-ready" : ""}`}
            aria-live="polite"
          >
            <span aria-hidden><i /></span>
            {world.revealReady
              ? "World ready"
              : world.tierReady && !hasWebGL
                ? "Lightweight entrance"
                : world.worldPhase === "preparing"
                  ? "Preparing the world"
                  : "Warming the villa"}
          </div>
          <button
            className="gate-enter"
            type="button"
            autoFocus
            onClick={enter}
            disabled={exiting || !armed}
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
    </div>
    </>
  );
}
