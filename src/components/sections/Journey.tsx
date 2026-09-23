"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useTransform } from "framer-motion";
import { EASE, reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { JOURNEY } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";

const pClass = "t-body";

// Sun above the horizon? Same subsolar math the globe's terminator runs on.
function isDay(lat: number, lng: number, now: Date) {
  const day = (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
  const decl = ((23.44 * Math.sin((2 * Math.PI * (day + 284)) / 365)) * Math.PI) / 180;
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60;
  const ha = ((lng - (180 - hours * 15)) * Math.PI) / 180;
  const latR = (lat * Math.PI) / 180;
  return Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(ha) > 0;
}

// 30s tick, InstrumentFrame's useSyncExternalStore pattern — server renders
// nothing, the client fills the row in with the real clock.
function subscribeTick(cb: () => void) {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
}

/** The flight bar's live endpoints — local time and day/night at each end,
    the same truth the globe above is lit by. */
function FlightEnds() {
  const tick = useSyncExternalStore(
    subscribeTick,
    () => Math.floor(Date.now() / 30_000),
    () => 0,
  );
  if (!tick) return null;
  const now = new Date();
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
  return (
    <span className="mt-2 flex w-full max-w-[360px] flex-wrap justify-between gap-x-4 t-label tabular-nums">
      {JOURNEY.ends.map((e) => (
        <span key={e.city}>
          {e.city} {fmt(e.tz)} · {isDay(e.lat, e.lng, now) ? "day" : "night"}
        </span>
      ))}
    </span>
  );
}

/** Thin flight line under the coordinates — fills as the ship crosses. */
function FlightBar() {
  const world = useWorld();
  const scaleX = useTransform(world.progress.journey, [0.3, 0.62], [0, 1], {
    clamp: true,
  });
  return (
    <span className="mt-3 block h-px w-full max-w-[360px] bg-divider">
      <motion.span
        style={{ scaleX }}
        className="block h-px origin-left bg-accent"
      />
    </span>
  );
}

/**
 * The flight, Nepal → the US. With the world running, this section is a long
 * scrub stage: the story sticks while the Earth rises full-bleed behind it and
 * the flight crosses, driven by scroll (see world/scenes/JourneyScene). Without
 * the canvas it's plain prose.
 */
export function Journey() {
  const [open, setOpen] = useState(false);
  const world = useWorld();
  const live = world.tier !== "off";
  const [first, ...rest] = JOURNEY.paragraphs;

  // Drag-to-spin the Earth. The canvas is behind the page (pointer-events-none),
  // so the sticky stage is the drag surface. Horizontal-dominant drags engage;
  // vertical ones stay with the browser (touch-pan-y) so the page still scrolls.
  const gesture = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (open || (e.target as HTMLElement).closest("button, a, [data-earth-no-drag]")) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        gesture.current = null; // vertical — let the page scroll
        return;
      }
      g.on = true;
      e.currentTarget.setPointerCapture(g.id);
      world.earthSpin.dragging.set(1);
    }
    world.earthSpin.y.set(world.earthSpin.y.get() + dx * 0.005);
    world.earthSpin.x.set(
      Math.min(0.9, Math.max(-0.9, world.earthSpin.x.get() + dy * 0.004)),
    );
    g.x = e.clientX;
    g.y = e.clientY;
  };
  const endDrag = () => {
    gesture.current = null;
    world.earthSpin.dragging.set(0);
  };

  const story = (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-100px" }}
      className={live ? "max-w-[600px]" : undefined}
    >
      <h1 className="t-display">{JOURNEY.title}</h1>
      <span className="mt-4 block t-label tabular-nums">{JOURNEY.coords}</span>
      {live && <FlightBar />}
      {live && <FlightEnds />}
      {live && <span className="journey-drag-story mt-3 block t-label italic">{JOURNEY.drag}</span>}

      {/* a little — the opening */}
      <p className={`mt-7 ${pClass}`}>{first}</p>

      {/* the rest — opens on request */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="mt-5 flex flex-col gap-5">
              {rest.map((p) => (
                <p key={p} className={pClass}>
                  {p}
                </p>
              ))}
            </div>
            <p className="mt-7 t-body italic text-ink">{JOURNEY.line}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => {
          const next = !open;
          setOpen(next);
          // the panel unsticks to read in full — land the reader at the section top
          if (next && live && window.matchMedia("(min-width: 768px)").matches)
            requestAnimationFrame(() => {
              const section = document.getElementById("journey");
              if (!section) return;
              const lenis = (window as unknown as {
                __lenis?: { scrollTo: (target: HTMLElement) => void };
              }).__lenis;
              if (lenis) lenis.scrollTo(section);
              else section.scrollIntoView({ behavior: "smooth" });
            });
        }}
        aria-expanded={open}
        className="mt-6 inline-flex min-h-11 items-center gap-2 t-label text-accent transition-colors hover:text-accent-hover"
      >
        {open ? `${JOURNEY.readLess} −` : `${JOURNEY.readMore} +`}
      </button>
    </motion.div>
  );

  if (!live) {
    return (
      <section id="journey" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
        <SectionLabel>Journey</SectionLabel>
        {story}
      </section>
    );
  }

  return (
    <section id="journey" className="journey-live relative min-h-[180vh] px-6 sm:min-h-[200vh]">
      {/* stays put while the Earth crosses; unsticks when opened to read in full */}
      <div
        className={`journey-stage ${open ? "" : "sticky top-0 min-h-svh cursor-grab active:cursor-grabbing"} touch-pan-y py-20 md:py-32`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="mx-auto max-w-[920px]">
          <SectionLabel>Journey</SectionLabel>
          <div className="journey-globe-space">
            <span className="t-label">{JOURNEY.drag}</span>
          </div>
          {/* window-seat glass — the story reads over the night flight */}
          <div
            data-earth-no-drag
            className="journey-story-card max-w-[640px] rounded-xl border border-ink/10 bg-bg/70 p-7 backdrop-blur-sm sm:p-9"
          >
            {story}
          </div>
        </div>
      </div>
    </section>
  );
}
