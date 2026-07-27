"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BOOKING, ELSEWHERE, HOME, NAME, ORBIT_NAV } from "@/lib/content";
import type { RoomGlyph, RoomHash, RoomNavItem } from "@/types";
import { useWorld } from "@/components/world/WorldProvider";
import { HouseMemory } from "@/components/HouseMemory";
import { InstrumentFrame } from "@/components/InstrumentFrame";
import { Pulse } from "@/components/Pulse";
import { SunHandle } from "@/components/SunHandle";
import { ThoughtCard } from "@/components/ThoughtCard";
import {
  HOME_ANCHORS,
  HOME_DIVE,
  beginHomeDive,
  setHomeHover,
} from "@/components/world/homeBridge";
import { requestDeskOpen } from "@/lib/deskBridge";

type OrbitRoom = RoomNavItem & { angle: number };

// v17b (owner: "only write Aayush") — the displayed name is the FIRST name
// only, each letter entering on its own beat. This reverses v10's full-name
// lockup and restores the earlier single-word ruling. The full name is not
// lost: it stays in the h1's aria-label and in the nav wordmark.
const [NAME_FIRST] = NAME.split(" ");
const ORBIT_ROOMS: OrbitRoom[] = ORBIT_NAV.map((room, index) => ({
  ...room,
  angle: -90 + index * (360 / ORBIT_NAV.length),
}));

function roundSvg(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

function polar(radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: roundSvg(50 + Math.cos(radians) * radius),
    y: roundSvg(50 + Math.sin(radians) * radius),
  };
}

function sectorPath(angle: number) {
  const half = 180 / ORBIT_ROOMS.length;
  const outerStart = polar(45.6, angle - half);
  const outerEnd = polar(45.6, angle + half);
  const innerEnd = polar(27.4, angle + half);
  const innerStart = polar(27.4, angle - half);
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A 45.6 45.6 0 0 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A 27.4 27.4 0 0 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function go(hash: RoomHash) {
  window.location.hash = hash;
}

/** The channel marks (v17). Restored — v15 deleted these when the socials
 *  became text-only, which left nothing recognizable at a glance. Sized by
 *  CSS (not utility classes) so the tile owns the scale. */
function SocialGlyph({ name }: { name: string }) {
  if (name.startsWith("X")) {
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.89-6.39L6.48 22H3.36l7.26-8.3L2.98 2h6.4l4.42 5.84L18.9 2Zm-1.1 17.84h1.73L8.44 4.05H6.59L17.8 19.84Z" />
      </svg>
    );
  }
  if (name === "Substack") {
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
        <path d="M4 3h16v2.7H4zM4 8.1h16v2.7H4zM4 13.2h16V21l-8-4.5L4 21z" />
      </svg>
    );
  }
  if (name === "GitHub") {
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.05-.01-1.91-2.78.62-3.37-1.2-3.37-1.2-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.86.09-.66.35-1.12.64-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.35 9.35 0 0 1 12 6.94c.85 0 1.69.12 2.49.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.38-.01 2.49-.01 2.83 0 .27.18.59.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
      <path d="M5.4 7.8H2.2V22h3.2V7.8ZM3.8 2A1.9 1.9 0 1 0 3.8 5.8 1.9 1.9 0 0 0 3.8 2ZM22 13.8c0-4.28-2.28-6.27-5.32-6.27-2.45 0-3.55 1.35-4.16 2.3V7.8H9.3c.04 1.35 0 14.2 0 14.2h3.22v-7.93c0-.42.03-.85.16-1.15.35-.85 1.16-1.73 2.51-1.73 1.77 0 2.48 1.35 2.48 3.33V22H22v-8.2Z" />
    </svg>
  );
}

function RoomGlyphIcon({ glyph }: { glyph: RoomGlyph }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (glyph === "home") {
    return <svg viewBox="0 0 24 24" aria-hidden><path {...common} d="m4 11 8-7 8 7v9H4zM9 20v-6h6v6" /></svg>;
  }
  if (glyph === "work") {
    return <svg viewBox="0 0 24 24" aria-hidden><path {...common} d="M4 6h16M4 12h10M4 18h16M17 10l3 2-3 2" /></svg>;
  }
  if (glyph === "about") {
    return <svg viewBox="0 0 24 24" aria-hidden><circle {...common} cx="12" cy="8" r="3" /><path {...common} d="M5 20c.8-4.3 3.1-6.4 7-6.4s6.2 2.1 7 6.4" /></svg>;
  }
  if (glyph === "journey") {
    return <svg viewBox="0 0 24 24" aria-hidden><circle {...common} cx="5" cy="18" r="2" /><circle {...common} cx="19" cy="6" r="2" /><path {...common} d="M7 18c6 0 3-12 10-12M10 9l3 2-2 3" /></svg>;
  }
  if (glyph === "mind") {
    return <svg viewBox="0 0 24 24" aria-hidden><circle {...common} cx="12" cy="12" r="8" /><circle {...common} cx="12" cy="12" r="4" /><circle fill="currentColor" cx="12" cy="12" r="1.1" /></svg>;
  }
  if (glyph === "writing") {
    return <svg viewBox="0 0 24 24" aria-hidden><path {...common} d="m5 19 1.1-4.6L16.8 3.7a2.1 2.1 0 0 1 3 3L9.1 17.4 5 19ZM14.8 5.7l3.5 3.5M6.1 14.4l3 3" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden><path {...common} d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" /><circle {...common} cx="12" cy="12" r="3.5" /></svg>;
}

/** The orbit dial — the home's living instrument. It rides the stage's
 *  center cell (never clipped); hovering a node flares the matching house
 *  window, clicking dives through it. */
function PortfolioOrbit({
  onEnter,
  onPreview,
  hot,
}: {
  onEnter: (hash: RoomHash) => void;
  onPreview: (hash: RoomHash | null) => void;
  hot: boolean;
}) {
  const [focused, setFocused] = useState<OrbitRoom>(ORBIT_ROOMS[0]);
  const corePoints = ORBIT_ROOMS.map((room) => polar(12, room.angle));
  const corePolygon = corePoints.map((point) => `${point.x},${point.y}`).join(" ");
  const coreStar = [...corePoints, corePoints[0], corePoints[2], corePoints[4], corePoints[6], corePoints[1], corePoints[3], corePoints[5], corePoints[0]]
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  return (
    <nav
      data-no-drag
      className={`portfolio-orbit rise rise-3 ${hot ? "is-hot" : ""}`}
      aria-label="Portfolio room dial"
      onPointerLeave={() => {
        setFocused(ORBIT_ROOMS[0]);
        onPreview(null);
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setFocused(ORBIT_ROOMS[0]);
        onPreview(null);
      }}
    >
      <div className="portfolio-orbit-plate" aria-hidden>
        <svg viewBox="0 0 100 100" role="presentation">
          <defs>
            <radialGradient id="orbit-core-light" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="var(--cloud-light)" stopOpacity=".24" />
              <stop offset=".52" stopColor="var(--accent)" stopOpacity=".08" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="26" fill="url(#orbit-core-light)" />
          {ORBIT_ROOMS.map((room) => (
            <path
              key={`sector-${room.index}`}
              d={sectorPath(room.angle)}
              className={`orbit-sector ${focused.index === room.index ? "is-active" : ""}`}
            />
          ))}
          <circle className="orbit-line orbit-line-outer" cx="50" cy="50" r="46" />
          <circle className="orbit-line orbit-line-rail" cx="50" cy="50" r="43" />
          <circle className="orbit-line" cx="50" cy="50" r="37" />
          <circle className="orbit-line orbit-line-rail" cx="50" cy="50" r="31" />
          <circle className="orbit-line orbit-line-dashed" cx="50" cy="50" r="27" />
          <circle className="orbit-line orbit-line-core" cx="50" cy="50" r="13" />
          {Array.from({ length: 56 }, (_, index) => {
            const angle = (index / 56) * Math.PI * 2;
            const major = index % 7 === 0;
            const r1 = major ? 42.3 : 44;
            const r2 = 46;
            return (
              <line
                key={index}
                className={major ? "orbit-tick orbit-tick-major" : "orbit-tick"}
                x1={roundSvg(50 + Math.cos(angle) * r1)}
                y1={roundSvg(50 + Math.sin(angle) * r1)}
                x2={roundSvg(50 + Math.cos(angle) * r2)}
                y2={roundSvg(50 + Math.sin(angle) * r2)}
              />
            );
          })}
          {ORBIT_ROOMS.map((room) => {
            const angle = (room.angle * Math.PI) / 180;
            return (
              <line
                key={room.index}
                className="orbit-spoke"
                x1={roundSvg(50 + Math.cos(angle + Math.PI / ORBIT_ROOMS.length) * 13)}
                y1={roundSvg(50 + Math.sin(angle + Math.PI / ORBIT_ROOMS.length) * 13)}
                x2={roundSvg(50 + Math.cos(angle + Math.PI / ORBIT_ROOMS.length) * 46)}
                y2={roundSvg(50 + Math.sin(angle + Math.PI / ORBIT_ROOMS.length) * 46)}
              />
            );
          })}
          <polygon className="orbit-core-polygon" points={corePolygon} />
          <path className="orbit-core-star" d={coreStar} />
          {corePoints.map((point, index) => (
            <circle key={`core-${index}`} className="orbit-core-dot" cx={point.x} cy={point.y} r=".65" />
          ))}
          <path className="orbit-cross" d="M47 50h6M50 47v6" />
          <circle className="orbit-scan" cx="50" cy="50" r="40" pathLength="100" />
        </svg>
      </div>

      <div className="portfolio-orbit-core" aria-live="polite">
        <span>AT / Index</span>
        <strong>{focused.label}</strong>
        <p>{focused.index}</p>
      </div>

      {ORBIT_ROOMS.map((room) => {
        const angle = (room.angle * Math.PI) / 180;
        const left = roundSvg(50 + Math.cos(angle) * 36.3);
        const top = roundSvg(50 + Math.sin(angle) * 36.3);
        const active = focused.index === room.index;
        return (
          <button
            key={room.index}
            type="button"
            aria-current={room.hash === null ? "page" : undefined}
            onPointerEnter={() => {
              setFocused(room);
              onPreview(room.hash);
            }}
            onFocus={() => {
              setFocused(room);
              onPreview(room.hash);
            }}
            onClick={() => {
              setFocused(room);
              if (room.hash) onEnter(room.hash);
            }}
            className={`portfolio-orbit-node ${active ? "is-active" : ""}`}
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <RoomGlyphIcon glyph={room.glyph} />
            <span className="portfolio-orbit-number">{room.index}</span>
            <span>{room.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function StaticHouse() {
  return (
    <div className="home-static-house" aria-hidden>
      <svg viewBox="0 0 320 300">
        <defs>
          <linearGradient id="static-house-wall" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#8c7459" />
            <stop offset="1" stopColor="#4f4032" />
          </linearGradient>
        </defs>
        <ellipse cx="160" cy="265" rx="124" ry="22" fill="#090807" opacity=".42" />
        <path d="M48 122 160 35l112 87v128H48z" fill="url(#static-house-wall)" stroke="#d6b58f" strokeOpacity=".28" />
        <path d="M30 128 160 20l130 108" fill="none" stroke="#a75a41" strokeWidth="17" strokeLinecap="round" />
        <path d="M132 250v-85h56v85" fill="#211913" stroke="#e7bf79" strokeOpacity=".4" />
        {[72, 114, 206, 248].map((x, index) => (
          <rect key={x} x={x} y={index % 2 ? 140 : 158} width="25" height="34" fill="#e7bf79" opacity={0.42 + index * 0.08} />
        ))}
        <circle cx="160" cy="105" r="18" fill="#e58a63" opacity=".6" />
      </svg>
    </div>
  );
}

export function Hero() {
  const world = useWorld();
  const [hot, setHot] = useState<RoomHash | "door" | null>(null);
  const live = world.tier !== "off";
  const spotRefs = useRef<Partial<Record<RoomHash | "door", HTMLAnchorElement | HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const tick = () => {
      for (const [key, el] of Object.entries(spotRefs.current)) {
        if (!el) continue;
        const a = HOME_ANCHORS[key as RoomHash | "door"];
        const vis = a ? a.vis : 0;
        if (a && vis > 0.05) {
          // the door is tall — give the knock a generous target (v11 bugfix)
          const s = Math.max(a.size * (key === "door" ? 1.9 : 1.3), 44);
          el.style.transform = `translate(${a.x - s / 2}px, ${a.y - s / 2}px)`;
          el.style.width = `${s}px`;
          el.style.height = `${s}px`;
          el.style.opacity = "1";
          el.style.pointerEvents = "auto";
        } else {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  const enterRoom = (hash: RoomHash) => {
    if (!live || HOME_DIVE.hash) {
      go(hash);
      return;
    }
    beginHomeDive(hash);
    window.dispatchEvent(new CustomEvent("home-dive-veil", { detail: { hash } }));
    window.setTimeout(() => go(hash), 640);
  };

  const gesture = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a, [data-no-drag]")) return;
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
        gesture.current = null;
        return;
      }
      g.on = true;
      try { e.currentTarget.setPointerCapture(g.id); } catch {}
      world.houseSpin.dragging.set(1);
    }
    world.houseSpin.y.set(world.houseSpin.y.get() + dx * 0.004);
    world.houseSpin.x.set(Math.min(0.35, Math.max(-0.35, world.houseSpin.x.get() + dy * 0.002)));
    g.x = e.clientX;
    g.y = e.clientY;
  };
  const endDrag = () => {
    gesture.current = null;
    world.houseSpin.dragging.set(0);
  };
  const setHover = (key: RoomHash | "door" | null) => {
    setHomeHover(key);
    setHot(key);
  };
  const previewRoom = (hash: RoomHash | null) => setHomeHover(hash);

  return (
    <section
      id="hero"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`home-hero relative flex min-h-svh overflow-hidden px-5 sm:px-8 lg:px-12 ${
        live ? "cursor-grab touch-pan-y active:cursor-grabbing" : ""
      }`}
    >
      {live && (
        // z-[32]: above the companion's z-30 stage — his body was eating door
        // clicks (v11 bugfix); hotspots are tiny per-frame-gated circles, so
        // he stays clickable everywhere else
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[32]">
          {HOME.rooms.map((r) => (
            <a
              key={r.hash}
              ref={(el) => { spotRefs.current[r.hash] = el; }}
              href={`#${r.hash}`}
              tabIndex={-1}
              onClick={(e) => { e.preventDefault(); enterRoom(r.hash); }}
              onPointerEnter={() => setHover(r.hash)}
              onPointerLeave={() => setHover(null)}
              className="group absolute left-0 top-0 block cursor-pointer rounded-full opacity-0"
              style={{ transition: "opacity 0.3s ease" }}
            >
              <span className={`absolute left-1/2 top-full flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-ink/15 bg-bg/80 px-3 py-1.5 t-label text-ink shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-200 ${hot === r.hash ? "translate-y-1 opacity-100" : "opacity-0"}`}>
                {r.name}
                <span className="font-normal text-ink-faint">{r.line}</span>
              </span>
            </a>
          ))}
          <button
            ref={(el) => { spotRefs.current.door = el; }}
            type="button"
            tabIndex={-1}
            onClick={() => window.dispatchEvent(new CustomEvent("house-knock"))}
            onPointerEnter={() => setHover("door")}
            onPointerLeave={() => setHover(null)}
            className="absolute left-0 top-0 block cursor-pointer rounded-full opacity-0"
          >
            <span className={`absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap rounded-full border border-ink/15 bg-bg/80 px-3 py-1.5 t-label text-ink backdrop-blur-md transition-opacity duration-200 ${hot === "door" ? "opacity-100" : "opacity-0"}`}>
              {HOME.door} →
            </span>
          </button>
          <SunHandle />
        </div>
      )}

      {/* the field at rest — its no-canvas / reduced-motion form. Must be the
          FIRST child of the fold: it is a z-index:0 sibling, so placed later
          in DOM order it paints OVER the dial (caught live). Scoped to the
          section on purpose — page.tsx's veil backs EVERY room, and cooling
          that would turn About, Work and Writing cool too. */}
      {!live && <div aria-hidden className="home-field-still" />}

      <div className="home-layout relative z-30 mx-auto flex w-full max-w-[1320px] flex-1 flex-col">
        <InstrumentFrame />

        <div className="home-stage relative flex-1">
          <header data-no-drag className="home-identity cursor-auto select-text">
            {/* v16 — the identity is an INSTRUMENT, not a crest. Same plate
                construction as the two corner readouts: the page reads as one
                system. The A/T monogram survives in the head as a system tag,
                which keeps the tie to the gate without the heraldry (the wax
                seal, the calligraphic flourish and the serif name all went). */}
            <div className="home-idplate rise rise-1">
              {/* v17b — the first name only (owner: "only write Aayush").
                  The FULL name stays in aria-label, so screen readers and
                  crawlers still get it — the v10 precedent for this exact
                  ruling. NAME_LAST remains the nav wordmark's job. */}
              <h1 className="home-name" aria-label={NAME}>
                <span aria-hidden className="home-name-line">
                  {NAME_FIRST.split("").map((ch, i) => (
                    <span key={`f${i}`} className="home-name-ch" style={{ "--chi": i } as CSSProperties}>
                      {ch}
                    </span>
                  ))}
                </span>
              </h1>
              {/* v26 — the one written act under the name: straight to the
                  appointment desk, which arrives unfolded (deskBridge). Plain
                  hash anchor (the ThoughtCard precedent) — no dive veil. */}
              <a className="home-book" href="#links" onClick={() => requestDeskOpen()}>
                {BOOKING.foldedCta}
                <span aria-hidden> →</span>
              </a>
              {/* the plate's own rule is ALIVE — the Pulse trace continuing
                  into a hairline (the v12 "one rule" ruling, now internal) */}
              <div className="home-divider" aria-hidden>
                <Pulse />
              </div>
              {/* the channel bank (v17) — four ports on the instrument, not
                  four app buttons. Mark + name so it reads without English.
                  The visible label IS the accessible name (no aria-label). */}
              <nav data-no-drag aria-label="Social links" className="home-socials">
                {ELSEWHERE.map((link, i) => (
                  <a
                    key={link.name}
                    className="home-social-card"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ "--si": i } as CSSProperties}
                  >
                    <SocialGlyph name={link.name} />
                    <span>{link.name.replace(" (Twitter)", "")}</span>
                  </a>
                ))}
              </nav>
            </div>
            <ThoughtCard />
            {/* invisible bookkeeper: visit count + last-sky memory (feeds the
                garden and the foyer's "you were here last time") */}
            <HouseMemory />
          </header>

          <PortfolioOrbit
            onEnter={enterRoom}
            onPreview={previewRoom}
            hot={hot !== null && hot !== "door"}
          />

          <p className="home-house-hint rise rise-3">{HOME.directoryHint}</p>
          {!live && <StaticHouse />}
        </div>

      </div>
      <div aria-hidden className="home-mist pointer-events-none absolute inset-x-0 bottom-[8vh] z-10 h-[30vh] sm:bottom-[10vh] lg:bottom-[12vh] lg:h-[30vh]" />
    </section>
  );
}
