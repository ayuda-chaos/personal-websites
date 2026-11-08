"use client";

import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { motionValue } from "framer-motion";
import dynamic from "next/dynamic";
import { useWorld } from "@/components/world/WorldProvider";
import { setFieldThinking, markFieldSpoke } from "@/components/world/fieldBridge";
import { COMPANION, TOUR, MEETING_TYPES, PLATFORMS } from "@/lib/content";
import { resolveIntent, matchBookingIntent } from "@/lib/companion";
import { requestDeskOpen } from "@/lib/deskBridge";
import { generateDays, slotsForKind, bookableDates, type DeskDay } from "@/lib/booking";
import type { MeetingKind } from "@/types";
import type { Gesture, Spin } from "@/components/Companion";

type Reply = {
  answer: string;
  voice: "aayush" | "house";
  gesture?: "nod" | "thumbs";
  go?: string;
  href?: string;
  improvised?: boolean;
  provider?: string;
};
// the card's conversation (2026-07-23 — the owner superseded the old
// one-answer rule): UI keeps a short scrollable thread; the API still
// receives plain {role, content} history capped at 12
type UiMsg = {
  role: "user" | "assistant";
  content: string;
  meta?: { provider?: string; improvised?: boolean; go?: string; href?: string };
};
const THREAD_CAP = 16;

// v24 the booking wizard — a dedicated zone between thread and command row,
// NEVER thread messages (THREAD_CAP eviction + apiHistory purity are why).
// State survives console close (the slot never unmounts); reopen resumes.
type BookStep =
  | "kind"
  | "day"
  | "time"
  | "platform"
  | "name"
  | "email"
  | "confirm"
  | "sending"
  | "done"
  | "offline";
type BookState = {
  step: BookStep;
  kind?: MeetingKind;
  dayDate?: string;
  start?: number;
  end?: number;
  platform?: string;
  name?: string;
  email?: string;
  notice?: string;
  doneEmail?: string;
};
const BOOK_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// deliberate small duplication of BookingDesk's private formatters
const bookDayFmt = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
const bookSlotFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const bookFullFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const bookTimeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
function bookDateMs(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

// a poke is quick joy; sometimes the house philosophizes about it
const POKE_GESTURES: Gesture[] = ["dance", "jump", "thumbs", "wave", "no", "ack"];

/**
 * The companion lives OUTSIDE the hub router's keyed wrapper — presence that
 * travels, not a widget that resets. On home he stands tall on the hearth;
 * in the rooms he keeps to the lower corner, above the instrument chip. Ask
 * him (click) and a small card offers the map; pick or type a place and he
 * says his line, turns, and walks with you through the room change. The nav
 * bar's own room changes make him walk too — he goes where you go.
 *
 * The animated model waits until after the gate and browser idle. If WebGL
 * is unavailable or the model fails, a deliberate static robot remains —
 * the site's central character never silently disappears.
 */

const Companion = dynamic(() => import("@/components/Companion").then((m) => m.Companion), {
  ssr: false,
});

const noopSubscribe = () => () => {};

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
  if (typeof window === "undefined") return "";
  const hash = window.location.hash.slice(1);
  return hash === "hero" ? "" : hash;
}

function StaticRobot() {
  return (
    <div className="absolute inset-x-[8%] bottom-[4%] top-[16%] drop-shadow-[0_24px_30px_rgba(0,0,0,0.42)]" aria-hidden>
      <svg viewBox="0 0 180 300" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="robot-clay" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#d48763" />
            <stop offset=".48" stopColor="#a9573e" />
            <stop offset="1" stopColor="#693226" />
          </linearGradient>
          <linearGradient id="robot-cream" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#f4f0e8" />
            <stop offset=".48" stopColor="#c8c4bb" />
            <stop offset="1" stopColor="#716f6a" />
          </linearGradient>
          <filter id="robot-signal"><feGaussianBlur stdDeviation="2.4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <ellipse cx="90" cy="284" rx="70" ry="13" fill="none" stroke="#69ddcf" strokeOpacity=".32" />
        <ellipse cx="90" cy="284" rx="48" ry="8" fill="none" stroke="#efad6f" strokeOpacity=".34" />
        <ellipse cx="90" cy="285" rx="58" ry="10" fill="#000" opacity=".32" />
        <rect x="54" y="28" width="72" height="66" rx="25" fill="url(#robot-cream)" stroke="#fff" strokeOpacity=".18" />
        <rect x="62" y="47" width="56" height="31" rx="14" fill="#171310" />
        <circle cx="80" cy="62" r="4.8" fill="#73e7d5" filter="url(#robot-signal)" />
        <circle cx="100" cy="62" r="4.8" fill="#73e7d5" filter="url(#robot-signal)" />
        <path d="M81 76q9 7 18 0" fill="none" stroke="#e8bd75" strokeWidth="3" strokeLinecap="round" />
        <rect x="71" y="91" width="38" height="17" rx="8" fill="#27211c" />
        <path d="M48 112q42-23 84 0l-7 91q-35 20-70 0z" fill="url(#robot-clay)" stroke="#f2d4bd" strokeOpacity=".2" />
        <rect x="72" y="126" width="36" height="28" rx="10" fill="#211b17" />
        <path d="M82 141h16" stroke="#e8bd75" strokeWidth="3" strokeLinecap="round" />
        <path d="M51 121 25 164q-6 11 4 17t17-4l23-38" fill="none" stroke="url(#robot-cream)" strokeWidth="18" strokeLinecap="round" />
        <path d="M129 121 153 88q7-10 16-3t3 17l-24 46" fill="none" stroke="url(#robot-cream)" strokeWidth="18" strokeLinecap="round" />
        <circle cx="166" cy="84" r="12" fill="url(#robot-clay)" />
        <path d="m69 202-7 66" stroke="url(#robot-cream)" strokeWidth="22" strokeLinecap="round" />
        <path d="m111 202 8 66" stroke="url(#robot-cream)" strokeWidth="22" strokeLinecap="round" />
        <path d="M45 275h31M104 275h31" stroke="#2b241f" strokeWidth="16" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function CompanionSlot() {
  const world = useWorld();
  const [ready, setReady] = useState(false);
  // ?full preview: never fail silently — name the blocker on screen.
  // useSyncExternalStore, not a state initializer: reading location.search
  // during the first render made server and client trees disagree and threw
  // a hydration mismatch on every ?full load (fixed 2026-07-16).
  const preview = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).has("full"),
    () => false,
  );
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [view, setView] = useState(readHash);
  const [open, setOpen] = useState(false);
  const [gesture, setGesture] = useState<Gesture>("idle");
  const [line, setLine] = useState<string | null>(null);
  const [thread, setThread] = useState<UiMsg[]>([]);
  const [asking, setAsking] = useState(false);
  const [talking, setTalking] = useState(false);
  const [tour, setTour] = useState<number | null>(null);
  // v24 — the booking wizard's draft + its availability snapshot
  const [book, setBook] = useState<BookState | null>(null);
  const [bookDays, setBookDays] = useState<DeskDay[] | null>(null);
  // handlers and the hashchange listener need the current tour step without
  // re-subscribing — synced in an effect (refs must not be written in render)
  const tourRef = useRef<number | null>(null);
  useEffect(() => {
    tourRef.current = tour;
  }, [tour]);

  // v13 — his reasoning reaches the field. While he thinks the medium widens
  // (more interference, possibility open); the answer collapses it. `asking`
  // is the only honest "thinking" signal: `talking` is set at the same moment
  // the question is sent, so it spans reasoning AND output and can't tell the
  // two apart — and the whole point is that they are different experiences.
  // The <html> class is the dial's signal (the .companion-here / .house-open
  // precedent), so Hero needs no new state for it.
  useEffect(() => {
    setFieldThinking(asking);
    document.documentElement.classList.toggle("at01-thinking", asking);
  }, [asking]);

  // he can be unmounted mid-question (jank retreat, tier flip) — never leave
  // the field or the dial pinned open
  useEffect(
    () => () => {
      setFieldThinking(false);
      document.documentElement.classList.remove("at01-thinking");
    },
    [],
  );
  const timers = useRef<number[]>([]);
  const selfNav = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  // drag-to-spin channel (read by Buddy each frame) + poke/drag disambiguation
  const spin = useMemo<Spin>(() => ({ v: motionValue(0), dragging: motionValue(0) }), []);
  const drag = useRef({ x: 0, v0: 0, moved: false });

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
      // ?full preview: replay the arrival show every load.
      if (new URLSearchParams(window.location.search).has("full")) {
        sessionStorage.removeItem("companion-waved");
      }
    } catch {}
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 900));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    let id = 0;
    // phones: his canvas is a second WebGL context + model parse — booting
    // it inside the arrival stuttered the house rise (measured), so he waits
    // for the world's own ~2s settle before asking for idle
    const wait = window.setTimeout(() => {
      id = ric(() => setReady(true), { timeout: 4000 } as IdleRequestOptions) as number;
    }, world.tier === "lite" ? 2200 : 0);
    return () => {
      window.clearTimeout(wait);
      cancel(id);
    };
  }, [world.gatePhase, world.tier]);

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

  // an answer joins the thread; he gestures and his mouth flutters
  const deliver = useCallback((r: Reply) => {
    clearTimers();
    // the output lands: the field collapses to one held band. This is the
    // ONE path every answer takes — improvised and signed alike.
    markFieldSpoke();
    setThread((t) =>
      [
        ...t,
        {
          role: "assistant" as const,
          content: r.answer,
          meta: { provider: r.provider, improvised: r.improvised, go: r.go, href: r.href },
        },
      ].slice(-THREAD_CAP),
    );
    setTalking(true);
    if (r.gesture) {
      setGesture(r.gesture === "thumbs" ? "thumbs" : "ack");
      at(1300, () => setGesture("idle"));
    } else {
      setGesture("ack");
      at(850, () => setGesture("idle"));
    }
    at(2300, () => setTalking(false));
  }, []);

  // the tour: speak each stop's line, walk there, wait for the visitor
  const beginStep = useCallback(
    (i: number) => {
      setOpen(false);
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

  // Home's primary action opens the companion directly. It also promotes the
  // lazy body immediately, so the click never appears to do nothing.
  useEffect(() => {
    const openCompanion = () => {
      setReady(true);
      setOpen(true);
      setGesture("wave");
      at(1500, () => setGesture("idle"));
    };
    window.addEventListener("companion-open", openCompanion);
    return () => window.removeEventListener("companion-open", openCompanion);
  }, []);

  // The house opening (v34 — the knock opens the villa; it used to open the
  // foyer overlay): he greets from his stage — a wave, no card.
  useEffect(() => {
    const greet = () => {
      setReady(true);
      setGesture("wave");
      at(1600, () => setGesture("idle"));
    };
    window.addEventListener("companion-greet", greet);
    return () => window.removeEventListener("companion-greet", greet);
  }, []);

  // the thread keeps its newest exchange in view (a DOM write, not state)
  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    const latest = el.lastElementChild as HTMLElement | null;
    // Start long answers at their beginning, not at the final paragraph.
    if (latest && thread.at(-1)?.role === "assistant") {
      el.scrollTop += latest.getBoundingClientRect().top - el.getBoundingClientRect().top;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [thread, asking]);

  // suggested questions follow the room you stand in
  const chips = useMemo(() => {
    const room = COMPANION.roomStarters[view] ?? [];
    const merged = [...room, ...COMPANION.starters.filter((s) => !room.includes(s))];
    return merged.slice(0, 3);
  }, [view]);

  // joy on demand — random clip + a quip; children may spam freely
  const poke = useCallback(() => {
    if (tourRef.current !== null) return; // never derail a tour
    clearTimers();
    const g = POKE_GESTURES[Math.floor(Math.random() * POKE_GESTURES.length)];
    const deep = Math.random() < 0.25;
    const pool = deep ? COMPANION.pokes.deep : COMPANION.pokes.quick;
    setLine(pool[Math.floor(Math.random() * pool.length)]);
    setGesture(g);
    at(g === "dance" ? 3000 : 1600, () => setGesture("idle"));
    at(2300, () => setLine(null));
  }, []);

  // v24 — the booking wizard. Every start is a user event (post-hydration),
  // so reading the clock directly is hydration-safe. The wizard *does*, it
  // doesn't *think* — no `asking`, no field involvement.
  const startBook = useCallback(() => {
    setBookDays(generateDays(Date.now()));
    setBook({ step: "kind" });
    setOpen(true);
  }, []);

  const cancelBook = useCallback(() => setBook(null), []);

  // "open the full desk" — the wizard dies first, then he walks; the desk
  // arrives unfolded via deskBridge.
  const deskEscape = useCallback(() => {
    requestDeskOpen();
    setBook(null);
    travel("links");
  }, [travel]);

  const sendBook = useCallback(async (b: BookState) => {
    if (!b.kind || b.start === undefined || !b.platform || !b.name || !b.email) return;
    setBook({ ...b, step: "sending" });
    const ctrl = new AbortController();
    const timeout = window.setTimeout(() => ctrl.abort(), 55_000);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: b.kind,
          platform: b.platform,
          start: new Date(b.start).toISOString(),
          name: b.name,
          email: b.email,
          note: "",
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          website: "",
        }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        setBook({ step: "done", doneEmail: b.email });
        setGesture("thumbs");
        setTalking(true);
        at(1300, () => setGesture("idle"));
        at(2200, () => setTalking(false));
        return;
      }
      const data = (await res.json().catch(() => null)) as { reason?: string } | null;
      if (data?.reason === "invalid-slot") {
        setBookDays(generateDays(Date.now()));
        setBook({
          step: "day",
          kind: b.kind,
          platform: b.platform,
          name: b.name,
          email: b.email,
          notice: COMPANION.book.invalid,
        });
        return;
      }
      setBook({ ...b, step: "offline" });
    } catch {
      setBook((prev) => (prev ? { ...prev, step: "offline" } : prev));
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  // typed text while the wizard is active: names, addresses, or a way out
  const bookInput = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      const lower = text.toLowerCase();
      if (lower === "never mind" || lower === "nevermind" || lower === "cancel" || lower === "stop") {
        cancelBook();
        return;
      }
      setBook((b) => {
        if (!b || b.step === "sending" || b.step === "done" || b.step === "offline") return b;
        if (b.step === "name") return { ...b, name: text.slice(0, 120), step: "email", notice: undefined };
        if (b.step === "email") {
          if (!BOOK_EMAIL_RE.test(text)) return { ...b, notice: COMPANION.book.badEmail };
          return { ...b, email: text.slice(0, 254), step: "confirm", notice: undefined };
        }
        return { ...b, notice: COMPANION.book.hint };
      });
    },
    [cancelBook],
  );

  // Exact room names still navigate instantly. Every actual question goes to
  // the grounded AI route first; signed answers remain the no-key fallback.
  const ask = useCallback(
    async (raw: string) => {
      // v24: the wizard owns typed input while active; booking words start it
      // BEFORE resolveIntent (contact/email/links aliases would insta-nav).
      if (book) {
        bookInput(raw);
        return;
      }
      if (matchBookingIntent(raw)) {
        startBook();
        return;
      }
      const intent = resolveIntent(raw);
      if (intent.kind === "none") return;
      if (intent.kind === "nav") {
        travel(intent.hash);
        return;
      }
      const question = raw.trim().slice(0, 1_200);
      const fallback = intent.entry;
      // the API gets the plain history BEFORE this exchange (capped at 12)
      const apiHistory = thread.map(({ role, content }) => ({ role, content })).slice(-12);
      setThread((t) => [...t, { role: "user" as const, content: question }].slice(-THREAD_CAP));
      setAsking(true);
      setTalking(true);
      setGesture("ack");
      const ctrl = new AbortController();
      const timeout = window.setTimeout(() => ctrl.abort(), 55_000);
      try {
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, history: apiHistory }),
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { answer?: string; provider?: string };
          if (data.answer) {
            deliver({
              answer: data.answer,
              voice: "house",
              improvised: true,
              provider: data.provider,
            });
            return;
          }
        }
      } catch {
        // Free providers can be busy; the signed memory answer still speaks.
      } finally {
        window.clearTimeout(timeout);
        setAsking(false);
      }
      deliver(fallback);
    },
    [book, bookInput, startBook, deliver, thread, travel],
  );

  // derived wizard views (cheap, render-time)
  const bookDayObj = book?.dayDate && bookDays ? bookDays.find((d) => d.date === book.dayDate) ?? null : null;
  const bookSlotList = book && bookDayObj ? slotsForKind(bookDayObj, book.kind ?? "intro") : [];
  const bookKindName = MEETING_TYPES.find((t) => t.id === book?.kind)?.name ?? "";
  const bookPlatformName = PLATFORMS.find((p) => p.id === book?.platform)?.name ?? "";

  // A slow frame budget no longer evicts the character for the whole visit.
  // The world tier already controls DPR; keeping this callback makes the
  // model's monitor one-shot without changing visible state.
  const retreat = useCallback(() => {}, []);

  const blocked =
    world.gatePhase !== "open"
      ? "waiting at the gate"
      : !ready
        ? "waiting for browser idle…"
        : null;

  // the hall draws his open doorway only while he actually stands —
  // every mount guard passed (v7: no CSS consumer — the house's real door
  // in HomeScene is his doorway now; the class stays for future styling)
  useEffect(() => {
    if (blocked) return;
    document.documentElement.classList.add("companion-here");
    return () => document.documentElement.classList.remove("companion-here");
  }, [blocked]);

  if (blocked) {
    return preview ? (
      <div className="t-label fixed bottom-3 right-3 z-50 rounded border border-accent/60 bg-bg/90 px-3 py-1.5 text-accent">
        companion: {blocked}
      </div>
    ) : null;
  }

  const home = view === "";
  const staticBody = world.tier === "off" || bodyError !== null;

  return (
    <div
      ref={wrapRef}
      className={`companion-stage pointer-events-none fixed z-30 block transition-all duration-700 ease-out ${
        home
          ? "bottom-[30px] right-[2px] h-[120px] w-[84px] sm:bottom-[36px] sm:right-[2%] sm:h-[168px] sm:w-[118px] md:bottom-3 md:right-[3%] md:h-[230px] md:w-[162px] lg:bottom-0 lg:right-[4%] lg:h-[230px] lg:w-[170px]"
          : "bottom-16 right-2 h-[160px] w-[114px] sm:bottom-20 sm:right-5 sm:h-[184px] sm:w-[132px]"
      }`}
    >
      {/* his standing glow — contact with the ground */}
      <div className="companion-ground absolute bottom-2 left-1/2 h-10 w-56 max-w-full -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,194,126,0.28),transparent_70%)] blur-md" />

      {/* his line, when he speaks — during a tour, the stop's line holds */}
      {(line ?? (tour !== null ? TOUR.steps[tour].line : null)) && (
        <p className="companion-pop companion-line t-label absolute top-4 right-full mr-3 w-max whitespace-nowrap rounded border border-border/40 bg-bg/75 px-3 py-1 italic text-ink-soft backdrop-blur-sm">
          {line ?? TOUR.steps[tour as number].line}
        </p>
      )}

      {/* tour controls — the visitor sets the pace */}
      {tour !== null && (
        <div className="companion-pop companion-tour-controls pointer-events-auto absolute -top-8 right-0 flex w-max gap-2">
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

      {/* AT-01's console — the robot is a grounded portfolio interface, not a chat bubble. */}
      {open && (
        <section
          className="companion-console companion-pop pointer-events-auto"
          aria-label="AT-01 portfolio intelligence"
          aria-busy={asking}
        >
          <header className="companion-console-head">
            <div>
              <span>AT-01</span>
              <strong>Portfolio intelligence</strong>
            </div>
            <div className={`companion-console-state ${asking ? "is-thinking" : ""}`}>
              <i aria-hidden />
              {asking ? "Thinking" : "Memory ready"}
            </div>
            {thread.length > 0 && (
              <button
                type="button"
                className="companion-console-close"
                aria-label="New conversation"
                title="New conversation"
                onClick={() => {
                  setThread([]);
                  window.setTimeout(() => inputRef.current?.focus(), 0);
                }}
              >
                ↺
              </button>
            )}
            <button
              type="button"
              className="companion-console-close"
              aria-label="Close AT-01"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>

          <div className="companion-console-body" data-lenis-prevent>
            {thread.length === 0 && !asking && !book && (
              <div className="companion-console-intro">
                <p className="companion-console-kicker">Ask the portfolio, not a generic chatbot.</p>
                <p>
                  AT-01 answers from one human-editable memory: the work, ideas, writing, and rooms in this place.
                </p>
                <div className="companion-starters" aria-label="Suggested questions">
                  {COMPANION.starters.slice(0, 5).map((starter, index) => (
                    <button key={starter} type="button" onClick={() => void ask(starter)}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {thread.length > 0 && (
              <div ref={threadRef} className="companion-thread" data-lenis-prevent aria-live="polite">
                {thread.map((msg, index) =>
                  msg.role === "user" ? (
                    <p key={index} className="companion-question">
                      <span>Visitor /</span> {msg.content}
                    </p>
                  ) : (
                    <article key={index} className="companion-msg">
                      <p>{msg.content}</p>
                      <div className="companion-answer-meta">
                        <span>{msg.meta?.provider ?? "Local response"}</span>
                        <span>{msg.meta?.provider ? "Portfolio-informed" : "Portfolio notes & reflections"}</span>
                      </div>
                      {index === thread.length - 1 && (msg.meta?.go !== undefined || msg.meta?.href) && (
                        <div className="companion-answer-actions">
                          {msg.meta.go !== undefined ? (
                            <button type="button" onClick={() => travel(msg.meta?.go as string)}>
                              Open room <span aria-hidden>↗</span>
                            </button>
                          ) : (
                            <a href={msg.meta.href}>Open source <span aria-hidden>↗</span></a>
                          )}
                        </div>
                      )}
                    </article>
                  ),
                )}
                {asking && (
                  <div className="companion-thinking">
                    <span className="companion-thinking-orbit" aria-hidden><i /></span>
                    <div>
                      <span>Reading portfolio memory</span>
                      <p>{[...thread].reverse().find((m) => m.role === "user")?.content}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {book ? (
              <div className="companion-book" aria-live="polite">
                {book.step === "kind" && (
                  <>
                    <p className="companion-book-prompt">{COMPANION.book.kind}</p>
                    <div className="companion-chips">
                      {MEETING_TYPES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setBook({ ...book, kind: t.id, step: "day", notice: undefined })}
                        >
                          {t.name} · {t.minutes} min
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {book.step === "day" && bookDays && (
                  <>
                    <p className="companion-book-prompt">{COMPANION.book.day}</p>
                    {book.notice && (
                      <p className="companion-book-notice" role="alert">
                        {book.notice}
                      </p>
                    )}
                    <div className="companion-chips">
                      {[...bookableDates(bookDays, book.kind ?? "intro")].slice(0, 8).map((date) => (
                        <button
                          key={date}
                          type="button"
                          onClick={() => setBook({ ...book, dayDate: date, step: "time", notice: undefined })}
                        >
                          {bookDayFmt.format(bookDateMs(date))}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {book.step === "time" && (
                  <>
                    <p className="companion-book-prompt">{COMPANION.book.time}</p>
                    <div className="companion-book-slots" data-lenis-prevent>
                      <div className="companion-chips">
                        {bookSlotList.map((slot) => (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() =>
                              setBook({ ...book, start: slot.start, end: slot.end, step: "platform", notice: undefined })
                            }
                          >
                            {bookSlotFmt.format(slot.start)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="companion-book-tz">{COMPANION.book.tzFoot}</p>
                  </>
                )}
                {book.step === "platform" && (
                  <>
                    <p className="companion-book-prompt">{COMPANION.book.platform}</p>
                    <div className="companion-chips">
                      {PLATFORMS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setBook({ ...book, platform: p.id, step: "name", notice: undefined });
                            requestAnimationFrame(() => inputRef.current?.focus());
                          }}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {(book.step === "name" || book.step === "email") && (
                  <>
                    <p className="companion-book-prompt">
                      {book.step === "name" ? COMPANION.book.name : COMPANION.book.email}
                    </p>
                    {book.notice && (
                      <p className="companion-book-notice" role="alert">
                        {book.notice}
                      </p>
                    )}
                  </>
                )}
                {book.step === "confirm" && (
                  <>
                    <p className="companion-book-prompt">{COMPANION.book.confirm}</p>
                    <p className="companion-book-sum">
                      <strong>{bookKindName}</strong> · {bookPlatformName}
                      <br />
                      {book.start !== undefined && book.end !== undefined && (
                        <>
                          {bookFullFmt.format(book.start)} to {bookTimeFmt.format(book.end)}
                        </>
                      )}
                      <br />
                      {book.name} · {book.email}
                    </p>
                    <div className="companion-chips">
                      <button type="button" onClick={() => void sendBook(book)}>
                        {COMPANION.book.send}
                      </button>
                    </div>
                  </>
                )}
                {book.step === "sending" && <p className="companion-book-prompt">{COMPANION.book.sending}</p>}
                {book.step === "done" && (
                  <p className="companion-book-prompt">
                    {COMPANION.book.done.replace("{email}", book.doneEmail ?? "")}
                  </p>
                )}
                {book.step === "offline" && <p className="companion-book-prompt">{COMPANION.book.offline}</p>}
                <div className="companion-book-foot">
                  <button type="button" className="companion-text-action" onClick={deskEscape}>
                    {COMPANION.book.deskLink}
                  </button>
                  {book.step !== "sending" && (
                    <button type="button" className="companion-text-action" onClick={cancelBook}>
                      {book.step === "done" || book.step === "offline" ? COMPANION.book.close : COMPANION.book.cancel}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="companion-chips" aria-label="Suggested questions">
                {chips.map((chip) => (
                  <button key={chip} type="button" disabled={asking} onClick={() => void ask(chip)}>
                    {chip}
                  </button>
                ))}
                <button type="button" className="companion-chip-book" disabled={asking} onClick={startBook}>
                  {COMPANION.book.chip}
                </button>
                <button
                  type="button"
                  className="companion-chip-tour"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new CustomEvent("companion-tour"));
                  }}
                >
                  {TOUR.label}
                </button>
              </div>
            )}



            <nav aria-label="Places AT-01 can open" className="companion-room-strip">
              {COMPANION.destinations.map((destination) => (
                <a
                  key={destination.label}
                  href={`#${destination.hash}`}
                  onClick={(event) => {
                    event.preventDefault();
                    travel(destination.hash);
                  }}
                >
                  {destination.label}
                </a>
              ))}
            </nav>
          </div>
            <form
              className="companion-command"
              onSubmit={(event) => {
                event.preventDefault();
                const value = inputRef.current?.value ?? "";
                if (inputRef.current) inputRef.current.value = "";
                if (book) bookInput(value);
                else void ask(value);
              }}
            >
              <span aria-hidden>›</span>
              <input
                ref={inputRef}
                type="text"
                maxLength={1200}
                disabled={asking || book?.step === "sending"}
                placeholder={
                  book?.step === "name"
                    ? COMPANION.book.nameHint
                    : book?.step === "email"
                      ? COMPANION.book.emailHint
                      : COMPANION.hint
                }
                aria-label={COMPANION.ask}
              />
              <button type="submit" disabled={asking || book?.step === "sending"}>Send</button>
            </form>
        </section>
      )}

      {/* the talk affordance — conversation lives one small chip away */}
      {tour === null && !open && (
        <button
          type="button"
          aria-label="Talk to the companion"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="companion-launch pointer-events-auto"
        >
          <span aria-hidden />
          {COMPANION.talk}
        </button>
      )}

      {/* his body — poke for joy, drag to spin him */}
      <div className="companion-avatar">
        <button
          type="button"
          aria-label="Poke the companion (drag to spin him)"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, v0: spin.v.get(), moved: false };
            spin.dragging.set(1);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
          }}
          onPointerMove={(e) => {
            if (spin.dragging.get() === 0) return;
            const dx = e.clientX - drag.current.x;
            if (Math.abs(dx) > 6) drag.current.moved = true;
            spin.v.set(Math.max(-2.4, Math.min(2.4, drag.current.v0 + dx * 0.012)));
          }}
          onPointerUp={() => {
            spin.dragging.set(0);
            if (!drag.current.moved) poke();
          }}
          onPointerCancel={() => {
            spin.dragging.set(0);
          }}
          style={{ touchAction: "pan-y" }}
          className="pointer-events-auto absolute inset-x-2 bottom-0 top-[12%] cursor-grab rounded active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
        {staticBody ? (
          <StaticRobot />
        ) : (
          <Quietly onFail={setBodyError}>
            <Companion gesture={gesture} speaking={line !== null || talking} spin={spin} onTooSlow={retreat} />
          </Quietly>
        )}
      </div>
      {preview && (
        <div className="t-label pointer-events-none fixed bottom-3 right-3 z-50 rounded border border-border/60 bg-bg/90 px-3 py-1.5 text-ink-faint">
          companion: rendered ✓
        </div>
      )}
    </div>
  );
}
