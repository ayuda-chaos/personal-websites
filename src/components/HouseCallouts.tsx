"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { FOYER, ROOM_PAGES } from "@/lib/content";
import { HOME_ANCHORS, HOME_OPEN, setHomeHover } from "@/components/world/homeBridge";
import type { RoomHash } from "@/types";

/**
 * The open house's callouts (v34, after elvarofficial/teardown): once the
 * villa has come apart, every room gets a label with a thin leader to its
 * pane — an anchor dot, a hairline, and a plate with the room's silk square,
 * index, name and line. They ride HOME_ANCHORS (the scene projects every
 * pane, lifted levels included) in one rAF loop; positions are written to the
 * DOM directly, never React state. Labels sit in two columns beside the house
 * (side = the pane's side of the house centre) and de-overlap vertically.
 * Below 1180px there's no room for leaders: the panes get index chips and the
 * caption lists the rooms. The labels are real links (keyboard path); the
 * scene's 3D accent follows hover and focus.
 */

const GAP = 10; // px between stacked labels in one column (on top of their height)
const REACH = 64; // px from the house's outermost anchor to the label column
const EDGE = 14; // px viewport margin

type Props = {
  open: boolean;
  lastRoom: string | null;
  onEnter: (hash: RoomHash) => void;
  onClose: () => void;
  onTour: () => void;
};

export function HouseCallouts({ open, lastRoom, onEnter, onClose, onTour }: Props) {
  const labels = useRef<Partial<Record<RoomHash, HTMLAnchorElement | null>>>({});
  const lines = useRef<Partial<Record<RoomHash, SVGPolylineElement | null>>>({});
  const dots = useRef<Partial<Record<RoomHash, SVGCircleElement | null>>>({});
  const firstFocus = useRef(false);

  useEffect(() => {
    if (!open) {
      firstFocus.current = false;
      return;
    }
    let raf = 0;
    const tick = () => {
      // teardown: the labels arrive once the mechanism has opened
      const ready = HOME_OPEN.ex > 0.72;
      const narrow = window.innerWidth < 1180;
      const pts: { hash: RoomHash; x: number; y: number }[] = [];
      for (const r of ROOM_PAGES) {
        const a = HOME_ANCHORS[r.hash];
        if (ready && a && a.vis > 0.05) pts.push({ hash: r.hash, x: a.x, y: a.y });
      }
      const on = new Set(pts.map((p) => p.hash));
      if (pts.length) {
        let minX = Infinity;
        let maxX = -Infinity;
        for (const p of pts) {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
        }
        const cx = (minX + maxX) / 2;
        // the house runs past its panes (terrace + entry to the east): the
        // door anchor counts toward the extent so no column lands on it
        const door = HOME_ANCHORS.door;
        if (door && door.vis > 0.05) maxX = Math.max(maxX, door.x + door.size * 0.35);
        const top = EDGE + 76;
        const bottom = window.innerHeight - 132; // clear of the caption bar
        for (const side of [-1, 1] as const) {
          const col = pts
            .filter((p) => (side < 0 ? p.x < cx : p.x >= cx))
            .sort((a, b) => a.y - b.y);
          let prev = -Infinity;
          const colX = side < 0 ? minX - REACH : maxX + REACH;
          for (const p of col) {
            const el = labels.current[p.hash];
            const line = lines.current[p.hash];
            const dot = dots.current[p.hash];
            if (!el) continue;
            if (narrow) {
              // index chip just beside the pane, no leader
              el.style.transform = `translate(${p.x + 8}px, ${p.y - 11}px)`;
              line?.setAttribute("points", "");
            } else {
              const w = el.offsetWidth;
              const h = el.offsetHeight;
              // stack by the plates' real height, never closer than GAP
              const y = Math.min(bottom, Math.max(top + h / 2, p.y, prev + h + GAP));
              prev = y;
              const left =
                side < 0
                  ? Math.max(EDGE, colX - w)
                  : Math.min(window.innerWidth - EDGE - w, colX);
              el.style.transform = `translate(${left}px, ${y - h / 2}px)`;
              // anchor → elbow → into the plate's near edge
              const edgeX = side < 0 ? left + w + 4 : left - 4;
              const elbowX = edgeX + (side < 0 ? 16 : -16);
              line?.setAttribute(
                "points",
                `${p.x.toFixed(1)},${p.y.toFixed(1)} ${elbowX.toFixed(1)},${y.toFixed(1)} ${edgeX.toFixed(1)},${y.toFixed(1)}`,
              );
            }
            dot?.setAttribute("cx", p.x.toFixed(1));
            dot?.setAttribute("cy", p.y.toFixed(1));
          }
        }
      }
      for (const r of ROOM_PAGES) {
        const v = on.has(r.hash) ? "1" : "0";
        const el = labels.current[r.hash];
        if (el && el.dataset.on !== v) el.dataset.on = v;
        const line = lines.current[r.hash];
        if (line && line.dataset.on !== v) line.dataset.on = v;
        const dot = dots.current[r.hash];
        if (dot && dot.dataset.on !== v) dot.dataset.on = v;
      }
      // keyboard: the first time the rooms appear, focus lands on the first —
      // only when the house was opened from the keyboard (focus also lights
      // the room's 3D accent, which must never stick for a mouse visitor)
      if (pts.length && !firstFocus.current) {
        firstFocus.current = true;
        const opener = document.activeElement;
        if (opener instanceof HTMLElement && opener.matches(":focus-visible")) {
          labels.current[pts[0].hash]?.focus({ preventScroll: true });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const labelEls = labels.current;
    const lineEls = lines.current;
    const dotEls = dots.current;
    return () => {
      cancelAnimationFrame(raf);
      // closing: every plate, leader and dot steps out with the house, and a
      // hover accent can't outlive the view it belonged to
      for (const r of ROOM_PAGES) {
        for (const el of [labelEls[r.hash], lineEls[r.hash], dotEls[r.hash]]) {
          if (el) el.dataset.on = "0";
        }
      }
      setHomeHover(null);
    };
  }, [open]);

  return (
    <nav
      aria-label={FOYER.title}
      aria-hidden={!open}
      className={`house-callouts ${open ? "is-open" : ""}`}
      data-no-drag
    >
      <svg className="house-callouts-lines" aria-hidden>
        {ROOM_PAGES.map((r) => (
          <g key={r.hash}>
            <polyline
              ref={(el) => {
                lines.current[r.hash] = el;
              }}
              data-on="0"
              className="house-callout-leader"
            />
            <circle
              ref={(el) => {
                dots.current[r.hash] = el;
              }}
              data-on="0"
              r="2.4"
              className="house-callout-dot"
            />
          </g>
        ))}
      </svg>
      {ROOM_PAGES.map((r, i) => (
        <a
          key={r.hash}
          ref={(el) => {
            labels.current[r.hash] = el;
          }}
          href={`#${r.hash}`}
          tabIndex={open ? 0 : -1}
          data-on="0"
          className="house-callout"
          style={{ "--door": `var(--door-${r.hash})`, "--ci": i } as CSSProperties}
          onClick={(e) => {
            e.preventDefault();
            onEnter(r.hash);
          }}
          onPointerEnter={() => setHomeHover(r.hash)}
          onPointerLeave={() => setHomeHover(null)}
          onFocus={() => setHomeHover(r.hash)}
          onBlur={() => setHomeHover(null)}
        >
          <span className="house-callout-mark" aria-hidden />
          <span className="house-callout-index">{r.index}</span>
          <span className="house-callout-name">{r.label}</span>
          <span className="house-callout-line">
            {lastRoom === r.hash ? FOYER.remember : r.line.toLowerCase()}
          </span>
        </a>
      ))}
      {/* the open view's caption — where you are, the tour, the way out */}
      <div className="house-caption">
        <p className="house-caption-eyebrow">{FOYER.eyebrow}</p>
        <p className="house-caption-sub">{FOYER.sub}</p>
        {/* phones: no room for leaders — the rooms read here */}
        <ul className="house-caption-rooms">
          {ROOM_PAGES.map((r) => (
            <li key={r.hash}>
              <a
                href={`#${r.hash}`}
                tabIndex={open ? 0 : -1}
                onClick={(e) => {
                  e.preventDefault();
                  onEnter(r.hash);
                }}
              >
                <span className="tabular-nums">{r.index}</span> {r.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="house-caption-acts">
          <button type="button" tabIndex={open ? 0 : -1} className="house-caption-tour" onClick={onTour}>
            {FOYER.tour}
          </button>
          <button type="button" tabIndex={open ? 0 : -1} className="house-caption-leave" onClick={onClose}>
            {FOYER.leave}
          </button>
        </div>
      </div>
    </nav>
  );
}
