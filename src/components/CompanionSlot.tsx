"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useWorld } from "@/components/world/WorldProvider";
import { COMPANION, TOUR } from "@/lib/content";
import { resolveIntent } from "@/lib/companion";
import type { Gesture } from "@/components/Companion";

// one spoken reply at a time — no chat log, each answer stands alone
type Reply = {
  answer: string;
  voice: "aayush" | "house";
  gesture?: "nod" | "thumbs";
  go?: string;
  href?: string;
};

/**
 * The companion lives OUTSIDE the hub router's keyed wrapper — presence that
 * travels, not a widget that resets. On home he stands tall on the hearth;
 * in the rooms he keeps to the lower corner, above the instrument chip. Ask
 * him (click) and a small card offers the map; pick or type a place and he
 * says his line, turns, and walks with you through the room change. The nav
 * bar's own room changes make him walk too — he goes where you go.
 *
 * All of P1's guardrails still hold: full tier only, after the gate, on
 * browser idle, lg+ widths, silent error boundary, self-retreat on jank —
 * the site stays complete when he never arrives.
 */

const Companion = dynamic(() => import("@/components/Companion").then((m) => m.Companion), {
  ssr: false,
});

const SLOW = "companion-slow";

class Quietly extends Component<
  { children: ReactNode; onFail?: (msg: string) => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: Error) {
    this.props.onFail?.(err?.message || "unknown error");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function readHash() {
  return typeof window === "undefined" ? "" : window.location.hash.slice(1);
}

// CSS `hidden sm:block` only hides the div — React would still mount a live
// WebGL canvas inside it. Gate the mount itself on the same breakpoint.
const wideQuery = () =>
  typeof window === "undefined" ? null : window.matchMedia("(min-width: 640px)");

export function CompanionSlot() {
  const world = useWorld();
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const [wide, setWide] = useState(() => wideQuery()?.matches ?? false);
  // ?full preview: never fail silently — name the blocker on screen
  const [preview] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("full"),
  );
  const [bodyError, setBodyError] = useState<string | null>(null);

  useEffect(() => {
    const mql = wideQuery();
    if (!mql) return;
    const sync = () => setWide(mql.matches);
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);
  const [view, setView] = useState(readHash);
  const [open, setOpen] = useState(false);
  const [gesture, setGesture] = useState<Gesture>("idle");
  const [line, setLine] = useState<string | null>(null);
  const [reply, setReply] = useState<Reply | null>(null);
  const [talking, setTalking] = useState(false);
  const [tour, setTour] = useState<number | null>(null);
  // handlers and the hashchange listener need the current tour step without
  // re-subscribing — synced in an effect (refs must not be written in render)
  const tourRef = useRef<number | null>(null);
  useEffect(() => {
    tourRef.current = tour;
  }, [tour]);
  const timers = useRef<number[]>([]);
  const selfNav = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const clearTimers = () => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  };
  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // mount gate — same guardrails as Phase 1
  useEffect(() => {
    if (world.gatePhase !== "open") return;
    try {
      // ?full preview: replay the arrival show and un-retreat him every load
      if (new URLSearchParams(window.location.search).has("full")) {
        sessionStorage.removeItem("companion-waved");
        sessionStorage.removeItem(SLOW);
      }
      if (sessionStorage.getItem(SLOW)) return;
    } catch {}
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 900));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => setReady(true), { timeout: 4000 } as IdleRequestOptions);
    return () => cancel(id as number);
  }, [world.gatePhase]);

  // he walks whenever the room changes — even when the nav bar did it.
  // a room change he didn't cause also ends a running tour, quietly.
  useEffect(() => {
    const onHash = () => {
      setView(readHash());
      setOpen(false);
      if (selfNav.current) {
        selfNav.current = false;
        return; // travel() already runs its own choreography
      }
      if (tourRef.current !== null) {
        setTour(null);
        setLine(null);
      }
      clearTimers();
      setGesture("walk");
      at(1400, () => setGesture("idle"));
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      clearTimers();
    };
  }, []);

  // close the card on click-away / Escape
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    inputRef.current?.focus();
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const travel = useCallback(
    (hash: string) => {
      setOpen(false);
      setReply(null);
      setTalking(false);
      clearTimers();
      if (hash === readHash()) {
        setLine(COMPANION.here);
        setGesture("ack");
        at(1500, () => {
          setGesture("idle");
          setLine(null);
        });
        return;
      }
      setLine(COMPANION.ack);
      setGesture("ack");
      at(450, () => {
        selfNav.current = true;
        window.location.hash = hash;
      });
      at(520, () => setGesture("walk"));
      at(2000, () => {
        setGesture("idle");
        setLine(null);
      });
    },
    [],
  );

  // a scripted answer lands in the card; he gestures and his mouth flutters
  const deliver = useCallback((r: Reply) => {
    clearTimers();
    setReply(r);
    setTalking(true);
    if (r.gesture) {
      setGesture(r.gesture === "thumbs" ? "thumbs" : "ack");
      at(1300, () => setGesture("idle"));
    }
    at(2300, () => setTalking(false));
  }, []);

  // the tour: speak each stop's line, walk there, wait for the visitor
  const beginStep = useCallback(
    (i: number) => {
      setOpen(false);
      setReply(null);
      setTour(i);
      const step = TOUR.steps[i];
      setTalking(true);
      if (step.hash !== readHash()) {
        travel(step.hash); // says his ack, nods, walks; tour line takes over after
      } else {
        clearTimers();
        setGesture("ack");
        at(1300, () => setGesture("idle"));
        at(2200, () => setTalking(false));
      }
    },
    [travel],
  );

  const endTour = useCallback(() => {
    setTour(null);
    setLine(null);
    setTalking(false);
  }, []);

  const nextStep = useCallback(() => {
    if (tourRef.current === null) return;
    const n = tourRef.current + 1;
    if (n < TOUR.steps.length) beginStep(n);
    else endTour();
  }, [beginStep, endTour]);

  // the hero's "Take the tour" control hands the visitor over here
  useEffect(() => {
    const start = () => beginStep(0);
    window.addEventListener("companion-tour", start);
    return () => window.removeEventListener("companion-tour", start);
  }, [beginStep]);

  const retreat = () => {
    try {
      sessionStorage.setItem(SLOW, "1");
    } catch {}
    setGone(true);
  };

  // lite tier gets him too — the frame-budget retreat is the honest guard;
  // only "off" (no WebGL / reduced motion) and sub-sm widths go bodiless
  const blocked =
    world.tier === "off"
      ? "tier off — no WebGL, or Reduce Motion is on"
      : !wide
        ? "window narrower than 640px"
        : gone
          ? bodyError
            ? `body failed: ${bodyError}`
            : "retreated — frame budget tripped"
          : !ready
            ? world.gatePhase !== "open"
              ? "waiting at the gate"
              : "waiting for browser idle…"
            : null;

  if (blocked) {
    return preview ? (
      <div className="t-label fixed bottom-3 right-3 z-50 rounded border border-accent/60 bg-bg/90 px-3 py-1.5 text-accent">
        companion: {blocked}
      </div>
    ) : null;
  }

  const home = view === "";

  return (
    <div
      ref={wrapRef}
      className={`pointer-events-none fixed z-30 hidden transition-all duration-700 ease-out sm:block ${
        home ? "bottom-1 right-[11%] h-[264px] w-[190px]" : "bottom-20 right-5 h-[172px] w-[124px]"
      }`}
    >
      {/* his standing glow — contact with the ground */}
      <div className="absolute bottom-2 left-1/2 h-8 w-36 max-w-full -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,194,126,0.28),transparent_70%)] blur-md" />

      {/* his line, when he speaks — during a tour, the stop's line holds */}
      {(line ?? (tour !== null ? TOUR.steps[tour].line : null)) && (
        <p className="companion-pop t-label absolute top-4 right-full mr-3 w-max whitespace-nowrap rounded border border-border/40 bg-bg/75 px-3 py-1 italic text-ink-soft backdrop-blur-sm">
          {line ?? TOUR.steps[tour as number].line}
        </p>
      )}

      {/* tour controls — the visitor sets the pace */}
      {tour !== null && (
        <div className="companion-pop pointer-events-auto absolute -top-8 right-0 flex w-max gap-2">
          <button
            type="button"
            onClick={nextStep}
            className="t-label rounded border border-accent/50 bg-bg/85 px-3 py-1 text-accent backdrop-blur-sm transition-colors hover:border-accent"
          >
            {tour < TOUR.steps.length - 1 ? TOUR.next : TOUR.end}
          </button>
          {tour < TOUR.steps.length - 1 && (
            <button
              type="button"
              onClick={endTour}
              className="t-label rounded border border-border/60 bg-bg/85 px-3 py-1 text-ink-faint backdrop-blur-sm transition-colors hover:text-ink-soft"
            >
              {TOUR.end}
            </button>
          )}
        </div>
      )}

      {/* the map card */}
      {open && (
        <div className="companion-pop pointer-events-auto absolute bottom-full right-0 mb-3 w-[238px] rounded border border-border/60 bg-bg/85 p-4 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.7)] backdrop-blur-md">
          <p className="t-label">{COMPANION.ask}</p>
          <form
            className="mt-2"
            onSubmit={(e) => {
              e.preventDefault();
              const intent = resolveIntent(inputRef.current?.value ?? "");
              if (inputRef.current) inputRef.current.value = "";
              if (intent.kind === "nav") travel(intent.hash);
              else if (intent.kind === "say" || intent.kind === "fallback") deliver(intent.entry);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              placeholder={COMPANION.hint}
              aria-label={COMPANION.ask}
              className="w-full border-b border-border bg-transparent pb-1 text-[15px] text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
            />
          </form>
          {reply ? (
            <div className="companion-pop mt-3" aria-live="polite">
              <p
                className={
                  reply.voice === "house"
                    ? "text-[14.5px] italic leading-relaxed text-ink-soft"
                    : "text-[15.5px] leading-relaxed text-ink"
                }
              >
                {reply.answer}
              </p>
              <div className="mt-3 flex flex-col items-start gap-1">
                {reply.go !== undefined ? (
                  <button
                    type="button"
                    onClick={() => travel(reply.go as string)}
                    className="t-label text-accent transition-colors hover:text-accent-hover"
                  >
                    {COMPANION.ack} →
                  </button>
                ) : reply.href ? (
                  <a href={reply.href} className="t-label text-accent transition-colors hover:text-accent-hover">
                    {COMPANION.ack} →
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setReply(null)}
                  className="t-label self-end text-ink-faint transition-colors hover:text-ink-soft"
                >
                  ↩ the map
                </button>
              </div>
            </div>
          ) : (
            <nav aria-label="Places the companion can take you" className="mt-3 flex flex-col">
              {COMPANION.destinations.map((d) => (
                <a
                  key={d.label}
                  href={`#${d.hash}`}
                  onClick={(e) => {
                    e.preventDefault();
                    travel(d.hash);
                  }}
                  className="flex items-center justify-between py-1.5 text-[15px] text-ink-soft transition-colors hover:text-accent"
                >
                  {d.label}
                  <span aria-hidden className="text-ink-faint">
                    →
                  </span>
                </a>
              ))}
            </nav>
          )}
        </div>
      )}

      {/* him, and the ask */}
      <button
        type="button"
        aria-label="Ask the companion where to go"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto absolute inset-x-2 bottom-0 top-[12%] cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      />
      <Quietly
        onFail={(msg) => {
          setBodyError(msg);
          setGone(true);
        }}
      >
        <Companion gesture={gesture} speaking={line !== null || talking} onTooSlow={retreat} />
      </Quietly>
      {preview && (
        <div className="t-label pointer-events-none fixed bottom-3 right-3 z-50 rounded border border-border/60 bg-bg/90 px-3 py-1.5 text-ink-faint">
          companion: rendered ✓
        </div>
      )}
    </div>
  );
}
