"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { animate, motion, useTransform } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { JOURNEY } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";
import { JOURNEY_LEG1 } from "@/components/world/constants";

// Where each chapter puts the flight: the three place stops fly the legs
// (Bardiya 0 → Kathmandu LEG1 → Dallas 1); the chapters after landing hold
// at Dallas. Derived from the content, so a new stop is one data edit.
const PLACE_F = [0, JOURNEY_LEG1, 1];
const STOP_F = (() => {
  let n = 0;
  return JOURNEY.chapters.map((c) => (c.at ? PLACE_F[Math.min(n++, PLACE_F.length - 1)] : 1));
})();
// teardown's state-to-state curve — the ship eases between stops
const FLIGHT_EASE = [0.65, 0, 0.35, 1] as const;

const fmtAt = ([lat, lng]: [number, number]) =>
  `${Math.abs(lat)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lng)}°${lng >= 0 ? "E" : "W"}`;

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

/** The flight line — reads world.journeyFlight, the SAME value that flies
    the ship on the globe, so the bar can never disagree with the motion.
    A tick at each place stop lights once the flight has passed it. */
function FlightBar() {
  const world = useWorld();
  return (
    <span className="journey-flightbar mt-3 block w-full max-w-[360px]">
      <span className="block h-px w-full bg-divider">
        <motion.span
          style={{ scaleX: world.journeyFlight }}
          className="block h-px origin-left bg-accent"
        />
      </span>
      {PLACE_F.map((at) => (
        <FlightTick key={at} at={at} />
      ))}
    </span>
  );
}

function FlightTick({ at }: { at: number }) {
  const world = useWorld();
  const opacity = useTransform(world.journeyFlight, (f) => (f >= at - 0.001 ? 1 : 0.32));
  return (
    <motion.span
      aria-hidden
      className="journey-tick"
      style={{ left: `${at * 100}%`, opacity }}
    />
  );
}

/**
 * The journey, as chapters along the flight (v34). His story reads as a
 * column of glass cards — Bardiya, Kathmandu, the United States, then the
 * silence, the building, and now — while the Earth stays beside it. The
 * chapter crossing the middle of the screen is the active one, and it flies
 * the ship to its stop (world.journeyFlight, one input for the ship, trail,
 * chips and the FlightBar). The flight HUD sticks above the column. Without
 * the canvas it's the same chapters as plain prose.
 */
export function Journey() {
  const world = useWorld();
  const live = world.tier !== "off";
  const [active, setActive] = useState(0);

  // the room opens at its top — the flight starts at Bardiya every visit
  useEffect(() => {
    world.journeyFlight.set(0);
  }, [world]);

  // the chapter crossing the reading band flies the ship to its stop
  // (animate() on a MotionValue stops the previous flight by itself)
  useEffect(() => {
    if (!live) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.stop);
          setActive(i);
          animate(world.journeyFlight, STOP_F[i], { duration: 1.8, ease: FLIGHT_EASE });
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    document.querySelectorAll("[data-stop]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [live, world]);

  // Drag-to-spin the Earth. The canvas is behind the page (pointer-events-none),
  // so the section is the drag surface. Horizontal-dominant drags engage;
  // vertical ones stay with the browser (touch-pan-y) so the page still scrolls.
  const gesture = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a, [data-earth-no-drag]")) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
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
      try {
        e.currentTarget.setPointerCapture(g.id);
      } catch {
        // synthetic pointers can't be captured — the drag still works
      }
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

  const card = live
    ? "journey-story-card rounded-xl border border-ink/10 bg-bg/70 p-7 backdrop-blur-sm sm:p-9"
    : "";

  const chapters = (
    <ol className="journey-chapters">
      {JOURNEY.chapters.map((c, i) => (
        <motion.li
          key={c.stop}
          data-stop={i}
          data-earth-no-drag
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-80px" }}
          className={`journey-chapter ${live ? "max-w-[640px]" : ""} ${card} ${
            live && active === i ? "is-active" : ""
          }`}
        >
          <p className="journey-kicker">
            <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <span aria-hidden> — </span>
            <span className="journey-kicker-stop">{c.stop}</span>
            {c.at && <span className="journey-kicker-at tabular-nums">{fmtAt(c.at)}</span>}
          </p>
          <div className="mt-5 flex flex-col gap-5">
            {c.paragraphs.map((p) => (
              <p key={p} className="t-body">
                {p}
              </p>
            ))}
          </div>
        </motion.li>
      ))}
    </ol>
  );

  if (!live) {
    return (
      <section id="journey" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
        <SectionLabel>Journey</SectionLabel>
        <h1 className="t-display">{JOURNEY.title}</h1>
        <span className="mt-4 block t-label tabular-nums">{JOURNEY.coords}</span>
        {chapters}
      </section>
    );
  }

  return (
    <section
      id="journey"
      className="journey-live relative cursor-grab touch-pan-y px-6 active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="journey-stage mx-auto max-w-[920px] py-20 md:py-32">
        <SectionLabel>Journey</SectionLabel>
        <div className="journey-globe-space">
          <span className="t-label">{JOURNEY.drag}</span>
        </div>
        {/* window-seat glass — the title reads over the night flight */}
        <motion.div
          data-earth-no-drag
          variants={reveal}
          initial="hidden"
          animate="visible"
          className={`max-w-[640px] ${card}`}
        >
          <h1 className="t-display">{JOURNEY.title}</h1>
          <span className="mt-4 block t-label tabular-nums">{JOURNEY.coords}</span>
          <span className="journey-drag-story mt-3 block t-label italic">{JOURNEY.drag}</span>
        </motion.div>
        {/* the flight instrument — sticks above the chapters while you read */}
        <div data-earth-no-drag className="journey-hud max-w-[640px]">
          <span className="journey-hud-stop t-label">
            <span className="tabular-nums">{String(active + 1).padStart(2, "0")}</span>
            <span aria-hidden> — </span>
            {JOURNEY.chapters[active]?.stop}
          </span>
          <FlightBar />
          <FlightEnds />
        </div>
        {chapters}
      </div>
    </section>
  );
}
