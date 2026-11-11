"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import {
  GATE_ENTER,
  GATE_ENTERING,
  GATE_KICKER,
  GATE_LINES,
  GATE_SKIP,
  GATE_STATUS,
  NAME,
  ROOM_PAGES,
} from "@/lib/content";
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
  // `shouldShow` reads sessionStorage on every render, and enter() writes
  // "gate-seen" — so on a first visit it flipped to false the instant Enter
  // was pressed: the gate unmounted in one frame and the home's interface
  // dropped over the still-closed door (only `?intro` replays ever played
  // the exit). `exiting` latches the gate through its own vanish.
  const showing = (shouldShow || exiting) && !dismissed;

  // measure the DOM stage interval so the modeled door lands inside it —
  // viewport fractions, refreshed on resize/scroll of the shell
  useEffect(() => {
    if (!showing) return;
    const stage = stageRef.current;
    if (!stage) return;
    const shell = stage.closest<HTMLElement>(".gate-shell");
    const measure = () => {
      const r = stage.getBoundingClientRect();
      const height = Math.max(window.innerHeight, 1);
      const doorHeight = Math.min(r.height * 0.9, r.width * 0.95, 480);
      setGateStage(
        (r.left + r.width / 2) / Math.max(window.innerWidth, 1),
        (r.top + r.height / 2) / height,
        doorHeight / height,
      );
      // the vignette's dark pool and ring follow the door's cell (v37: the
      // door is no longer at the screen's centre on phones). Shell-content
      // coordinates, because the vignette scrolls with the shell.
      if (shell && r.width > 0) {
        const s = shell.getBoundingClientRect();
        const cx = (r.left + r.width / 2 - s.left) / Math.max(shell.clientWidth, 1);
        const cy = (r.top + r.height / 2 - s.top + shell.scrollTop) / Math.max(shell.clientHeight, 1);
        shell.style.setProperty("--gate-cx", `${(cx * 100).toFixed(2)}%`);
        shell.style.setProperty("--gate-cy", `${(cy * 100).toFixed(2)}%`);
      }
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
  }, [showing]);

  useEffect(() => {
    if (showing) {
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
  }, [exiting, gatePhase, hasWebGL, setGatePhase, showing, world.arrive]);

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
    if (!showing || timedOut || !hasWebGL || world.revealReady) return;
    const t = window.setTimeout(() => setTimedOut(true), GATE_ARM_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [hasWebGL, showing, timedOut, world.revealReady]);
  // tierReady: don't arm on the pre-upgrade "off" guess — Enter pressed in
  // that window would skip the dive the world is still booting for
  const armed = world.tierReady && (!hasWebGL || world.revealReady || timedOut);

  // Boot watchdog: the canvas has GATE_BOOT_WATCHDOG_MS to reach a painted
  // frame; a wedged GPU/context degrades to the CSS threshold, which is a
  // complete entrance on its own.
  useEffect(() => {
    if (!showing || !hasWebGL || gateReady) return;
    const t = window.setTimeout(degrade, GATE_BOOT_WATCHDOG_MS);
    return () => window.clearTimeout(t);
  }, [hasWebGL, showing, gateReady, degrade]);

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
    if (!showing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); skip(); return; }
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, select")) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); enter(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showing, enter, skip]);

  if (!showing) return null;

  // "ready" lights the seven ticks: the world is real behind the door, or
  // there is no world to wait for (the no-canvas tier never sets revealReady)
  const ready = world.revealReady || (world.tierReady && !hasWebGL);
  const status = world.revealReady
    ? GATE_STATUS.ready
    : world.tierReady && !hasWebGL
      ? GATE_STATUS.light
      : world.worldPhase === "preparing"
        ? GATE_STATUS.preparing
        : GATE_STATUS.warming;

  return (
    <>
      <button className={`gate-skip ${exiting ? "is-exiting" : ""}`} type="button" onClick={skip}>
        {GATE_SKIP} <span aria-hidden>↗</span>
      </button>
      <div
        data-lenis-prevent
        className={`gate-shell fixed inset-0 z-[70] ${
          exiting ? "gate-shell-exiting" : ""
        } ${armed ? "gate-armed" : ""} ${live ? "gate-live" : "gate-static"}`}
      >
        <div className="gate-vignette" aria-hidden />
        <div className="gate-interface">
          {/* the name stands where the nav's wordmark will appear */}
          <div className="gate-masthead">
            <span className="gate-wordmark">{NAME}</span>
          </div>
          <header className="gate-copy">
            <p className="gate-kicker">{GATE_KICKER}</p>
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
          {/* the handle: status, the seven rooms, the act — one unit */}
          <div className="gate-handle">
            <p
              className={`gate-load-state ${world.revealReady ? "is-ready" : ""}`}
              aria-live="polite"
            >
              {status}
            </p>
            <span className={`gate-ticks ${ready ? "is-ready" : ""}`} aria-hidden>
              <b />
              {ROOM_PAGES.map((room, i) => (
                <i
                  key={room.hash}
                  style={{ "--door": `var(--door-${room.hash})`, "--i": i } as CSSProperties}
                />
              ))}
            </span>
            {/* aria-disabled, not disabled: the key stands from first paint
                and stays focusable; enter() itself refuses until armed */}
            <button
              className="gate-enter"
              type="button"
              onClick={enter}
              aria-disabled={exiting || !armed}
              onPointerEnter={() => armed && setGateDoorHover(true)}
              onPointerLeave={() => setGateDoorHover(false)}
              onFocus={() => armed && setGateDoorHover(true)}
              onBlur={() => setGateDoorHover(false)}
            >
              <span>{exiting ? GATE_ENTERING : GATE_ENTER}</span>
              <span aria-hidden>→</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
