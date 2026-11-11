"use client";

import { useEffect, useRef, useState } from "react";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { AruvinduLead, LinkRow, Status } from "@/components/sections/WorkParts";
import { WORK, WORK_INTRO, WORK_LABEL, WORK_LEAD, WORK_TITLE } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";
import { clearWorkStage, setWorkStage } from "@/components/world/workBridge";

const NAMES = [WORK_LEAD.name, ...WORK.map((w) => w.name)];
const LAST = NAMES.length - 1;

type Lenis = { scrollTo: (t: number, o?: { duration?: number }) => void };
const lenis = () => (window as unknown as { __lenis?: Lenis }).__lenis;

/**
 * THE TURNING GALLERY (v37, owner-chosen) — the Work room on phones and
 * portrait screens.
 *
 * The exhibition's pieces used to sit pinned at the screen's centre while
 * near-opaque cards scrolled over them, so on a phone the design was never
 * seen. Here each work is a SLIDE: a clear, frameless window (the canvas
 * shows through it) above its plate. The slides are a native horizontal
 * scroll-snap track, so the gesture is the phone's own — no gesture code.
 *
 * Two signals reach the scene (world/scenes/WorkScene):
 *   · the track's scroll position → `world.workFocus` (0→4), continuously,
 *     so the gallery turns with the thumb;
 *   · the window's rect → `workBridge.WORK_STAGE` (viewport fractions), so
 *     the pieces stand inside the window and follow the page.
 *
 * No `reveal`/`whileInView` on anything here: a transform on an ancestor
 * skews the window's rect for the length of its animation, and in-view
 * triggers would fire mid-swipe.
 */
export function WorkGallery() {
  const { workFocus } = useWorld();
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLOListElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const first = track.children[0] as HTMLElement | undefined;
    const second = track.children[1] as HTMLElement | undefined;
    const win = track.querySelector<HTMLElement>(".work-window");
    if (!first || !second || !win) return;

    const pitchPx = () => Math.max(second.offsetLeft - first.offsetLeft, 1);
    // where the FRONT window stands: the snap line is fixed in the track, so
    // x comes from the track (not from a slide, which moves as it scrolls);
    // y and the size come from the window itself
    const measure = () => {
      const vw = Math.max(document.documentElement.clientWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      const t = track.getBoundingClientRect();
      const w = win.getBoundingClientRect();
      setWorkStage(
        (t.left + first.offsetLeft + first.offsetWidth / 2) / vw,
        (w.top + w.height / 2) / vh,
        w.width / vw,
        w.height / vh,
        pitchPx() / vw,
      );
    };
    const turn = () => {
      const f = Math.min(Math.max(track.scrollLeft / pitchPx(), 0), LAST);
      workFocus.set(f);
      setActive(Math.round(f));
    };
    const relayout = () => {
      measure();
      turn();
    };

    measure();
    workFocus.set(Math.min(Math.max(track.scrollLeft / pitchPx(), 0), LAST));
    const ro = new ResizeObserver(relayout);
    ro.observe(track);
    ro.observe(win);
    // everything derives from `scroll`: Lenis captures and swallows the
    // window's `scrollend`, so a track listener for it would never fire
    track.addEventListener("scroll", turn, { passive: true });
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", relayout);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro.disconnect();
      track.removeEventListener("scroll", turn);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", relayout);
      clearWorkStage();
    };
  }, [workFocus]);

  // The track is as tall as the slide in front, not as the tallest one:
  // AruVindu's lead runs far longer than any plate, and the others would
  // leave a screen of empty scroll beneath them. Slides keep their natural
  // height (align-items: flex-start); the track clips to the active one.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const fit = () => {
      const slide = track.children[active] as HTMLElement | undefined;
      if (slide) track.style.height = `${slide.offsetHeight + 14}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    for (const slide of track.children) ro.observe(slide);
    return () => ro.disconnect();
  }, [active]);

  // the strip keeps the active name in view (its own scroller — never
  // scrollIntoView, which would move the page too)
  useEffect(() => {
    const strip = stripRef.current;
    const tab = strip?.children[active] as HTMLElement | undefined;
    if (!strip || !tab) return;
    strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  const go = (i: number) => {
    const track = trackRef.current;
    const strip = stripRef.current;
    const first = track?.children[0] as HTMLElement | undefined;
    const second = track?.children[1] as HTMLElement | undefined;
    if (!track || !strip || !first || !second) return;
    track.scrollTo({ left: i * (second.offsetLeft - first.offsetLeft), behavior: "smooth" });
    // deep in a long plate the piece's window is above the screen: bring it
    // back under the strip, so the tap shows what it turned to
    const gap = track.getBoundingClientRect().top - strip.getBoundingClientRect().bottom;
    if (gap < -1) {
      const l = lenis();
      if (l) l.scrollTo(window.scrollY + gap - 8);
      else window.scrollBy({ top: gap - 8, behavior: "smooth" });
    }
  };

  return (
    <section id="work" className="work-staged relative">
      <div className="work-staged-head">
        <SectionLabel>{WORK_LABEL}</SectionLabel>
        <h1 className="t-display">{WORK_TITLE}</h1>
        <p className="mt-3 t-body">{WORK_INTRO}</p>
      </div>

      {/* the names — which piece stands front, and the way to any of them */}
      <nav className="work-strip" aria-label="Works">
        <div ref={stripRef} className="work-strip-row">
          {NAMES.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => go(i)}
              className={`work-strip-tab ${active === i ? "is-active" : ""}`}
              aria-current={active === i ? "true" : undefined}
            >
              {i === 0 && <span className="work-tick-point" aria-hidden />}
              {name}
            </button>
          ))}
        </div>
      </nav>

      <ol ref={trackRef} className="work-track" data-lenis-prevent-horizontal>
        <li className="work-slide work-slide-lead">
          <div className="work-window" aria-hidden />
          <AruvinduLead />
        </li>
        {WORK.map((item) => (
          <li key={item.name} className="work-slide">
            <div className="work-window" aria-hidden />
            <article className="work-plate">
              <header className="work-plate-top">
                <Status status={item.status} />
              </header>
              <h2 className="t-topic work-plate-name">{item.name}</h2>
              <p className="work-for">{item.forWhom}</p>
              <LinkRow item={item} />
              <p className="t-body work-plate-text">{item.description}</p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
