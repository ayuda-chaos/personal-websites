"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, animate, motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { EASE, reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { MIND, VIPASSANA, type MindBlock } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";

const C = 170;
const RADII = [152, 116, 80, 44]; // world · body · thoughts · awareness

// Retreat pages — each `h` block opens a chapter owning the blocks after it.
// Derived at module scope, content untouched.
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const CHAPTERS = VIPASSANA.reduce<{ title: string; blocks: MindBlock[] }[]>((acc, b) => {
  if (b.type === "h") acc.push({ title: b.text, blocks: [] });
  else acc[acc.length - 1]?.blocks.push(b);
  return acc;
}, []);

// Chapter container — staggers its numeral row, title, and paragraphs (all `reveal`).
const chapterStagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

// Reading meta, derived — the owner's words stay untouched.
const READ_MIN = Math.max(
  1,
  Math.round(VIPASSANA.reduce((n, b) => n + b.text.split(/\s+/).length, 0) / 200),
);

/** The read system's spine (xl+): chapter list + live scroll progress. */
function ChapterRail({ target }: { target: RefObject<HTMLElement | null> }) {
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target, offset: ["start 0.35", "end 0.95"] });
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.ch));
      },
      // a band around the reading line — the chapter crossing it is "active"
      { rootMargin: "-35% 0px -55% 0px" },
    );
    document.querySelectorAll("[data-ch]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <nav aria-label="Chapters" className="absolute -left-[120px] bottom-28 top-16 hidden w-[170px] xl:block">
      <div className="sticky top-32 flex gap-4">
        <span className="relative w-px self-stretch bg-divider">
          <motion.span
            style={{ scaleY: scrollYProgress }}
            className="absolute inset-0 origin-top bg-accent"
          />
        </span>
        <ol className="flex flex-col gap-4">
          {CHAPTERS.map((ch, i) => (
            <li key={ch.title}>
              <button
                onClick={() => {
                  const el = document.getElementById(`mind-ch-${i}`);
                  if (!el) return;
                  const lenis = (
                    window as unknown as {
                      __lenis?: { scrollTo: (t: HTMLElement, o?: { offset?: number }) => void };
                    }
                  ).__lenis;
                  // native smooth scrollIntoView stalls against Lenis's RAF
                  if (lenis) lenis.scrollTo(el, { offset: -96 });
                  else el.scrollIntoView({ behavior: "smooth" });
                }}
                className={`text-left t-label transition-colors hover:text-accent ${
                  active === i ? "text-accent" : ""
                }`}
              >
                <span className="tabular-nums">{ROMAN[i]}</span> · {ch.title}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

/** Hairline–dot–hairline — divides chapters and closes the account. */
function Ornament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <span className="h-px flex-1 bg-divider" />
      <span className="animate-soft-breath h-1 w-1 rounded-full bg-accent" />
      <span className="h-px flex-1 bg-divider" />
    </div>
  );
}

/** Engraved rings — the no-canvas fallback for the 3D shells. */
function Rings() {
  return (
    <svg viewBox="0 0 340 340" fill="none" className="h-auto w-[min(70vw,300px)]">
      {RADII.map((r, i) => (
        <circle
          key={r}
          cx={C}
          cy={C}
          r={r}
          stroke="var(--accent)"
          strokeWidth={0.9}
          strokeOpacity={0.16 + i * 0.1}
        />
      ))}
      {RADII.map((r, i) => (
        <text
          key={`t${r}`}
          x={C}
          y={C - r + 15}
          textAnchor="middle"
          fill="var(--ink-faint)"
          style={{ font: "600 11px var(--font-ui), sans-serif" }}
        >
          {MIND.rings[i]}
        </text>
      ))}
      <circle cx={C} cy={C} r={11} fill="var(--accent)" fillOpacity={0.15} />
      <circle cx={C} cy={C} r={4} fill="var(--accent)" className="animate-soft-breath" />
    </svg>
  );
}

// v35 — the body scan's four phases over world.mindScan (MindScene reads the
// SAME value): the world · the body (the scan sweeps) · thoughts · awareness
const PHASES: [number, number][] = [
  [0, 0.22],
  [0.22, 0.52],
  [0.52, 0.76],
  [0.76, 1.01],
];

/** The layer you're passing through, crossfading with the scan's phase. */
function LayerLabels({ scan }: { scan: MotionValue<number> }) {
  // windows must NOT overlap — two display words superimposed read as broken
  // glyphs; the first holds from the start, the last to the end
  // offsets stay inside [0, 1]: framer runs scroll-linked opacity on WAAPI,
  // which rejects keyframe offsets outside it ("monotonically
  // non-decreasing" — paid for)
  // (and no duplicate offsets: the edge windows get their own 3-point ranges
  // — the first holds from the start, the last holds to the end)
  const last = PHASES.length - 1;
  const windows = PHASES.map(([a, b], i): [number[], number[]] =>
    i === 0
      ? [[0, b - 0.04, b - 0.005], [1, 1, 0]]
      : i === last
        ? [[a + 0.005, a + 0.04, 1], [0, 1, 1]]
        : [[a + 0.005, a + 0.04, b - 0.04, b - 0.005], [0, 1, 1, 0]],
  );
  // FUNCTION transforms on purpose: framer hands array-mapped scroll opacity
  // to WAAPI, and the accelerated first window climbed back to 1 after it
  // had faded (measured 0.18 → 1.0 across the scan) — computed in JS instead
  const ramp = (w: number[], o: number[]) => (v: number) => {
    if (v <= w[0]) return o[0];
    for (let j = 1; j < w.length; j++)
      if (v <= w[j]) return o[j - 1] + ((o[j] - o[j - 1]) * (v - w[j - 1])) / Math.max(w[j] - w[j - 1], 1e-6);
    return o[o.length - 1];
  };
  /* eslint-disable react-hooks/rules-of-hooks -- MIND.rings is constant */
  const opacities = windows.map(([w, o]) => useTransform(scan, ramp(w, o)));
  const caption = useTransform(scan, ramp([0, 0.06, 0.9, 1], [0, 1, 1, 0.6]));
  /* eslint-enable react-hooks/rules-of-hooks */

  return (
    // right-[10%], not tighter: at 1440 the caption's last line slid behind
    // AT-01's fixed corner chip at 5%
    <div className="mind-layers pointer-events-none absolute">
      {/* soft dark veil so the words land legibly over the bright shells */}
      <div
        aria-hidden
        className="absolute -inset-x-28 -inset-y-20 bg-[radial-gradient(ellipse_at_center,rgba(14,11,9,0.72),transparent_72%)]"
      />
      {/* the box must be as tall as its type: t-display sets the em so
          h-[1.12em] tracks the clamp — at h-10 the word painted over the
          caption below */}
      <div className="t-display relative h-[1.12em]">
        {MIND.rings.map((name, i) => (
          <motion.span
            key={name}
            style={{ opacity: opacities[i] }}
            className="t-display absolute right-0 top-0 whitespace-nowrap italic [text-shadow:0_2px_30px_rgba(14,11,9,0.95),0_0_10px_rgba(14,11,9,0.8)]"
          >
            {/* first letter capitalized at render — content stays verbatim */}
            {name[0].toUpperCase() + name.slice(1)}
          </motion.span>
        ))}
      </div>
      <motion.p
        style={{ opacity: caption }}
        className="relative mt-2 max-w-[300px] t-label italic text-ink"
      >
        {MIND.ringsCaption}
      </motion.p>
    </div>
  );
}

/** Folded by default — a quiet door, not an advertisement. */
export function Mind() {
  const [open, setOpen] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const world = useWorld();
  const live = world.tier !== "off";

  // v35 — the body scan's ONE input: a LOCAL scroll over the sticky travel
  // (exactly 0→1), published to world.mindScan for the scene. progress.mind
  // only ever reached ≈0.29→0.75 in the hub, so the old scene never arrived.
  const { scrollYProgress: scan } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  useEffect(() => {
    world.mindScan.set(scan.get());
    return scan.on("change", (v) => world.mindScan.set(v));
  }, [scan, world]);

  // Reading the account is attending — the whole field goes still.
  useEffect(() => {
    if (!live) return;
    const a = animate(world.stillness, open ? 1 : 0, { duration: 1.6, ease: EASE });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, live]);

  // Drag-to-turn the brain (Journey's earthSpin pattern) — the brain never
  // rotates on its own; it holds still until touched, and stays where you
  // leave it. Horizontal-dominant drags engage; vertical ones stay with the
  // browser (touch-pan-y) so the traversal still scrolls.
  const gesture = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (open || (e.target as HTMLElement).closest("button, a, [data-mind-no-drag]")) return;
    e.preventDefault();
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
      try {
        e.currentTarget.setPointerCapture(g.id);
      } catch {
        // synthetic pointers throw — the houseSpin lesson
      }
      world.mindSpin.dragging.set(1);
    }
    world.mindSpin.y.set(world.mindSpin.y.get() + dx * 0.005);
    world.mindSpin.x.set(
      Math.min(0.35, Math.max(-0.35, world.mindSpin.x.get() + dy * 0.004)),
    );
    g.x = e.clientX;
    g.y = e.clientY;
  };
  const endDrag = () => {
    gesture.current = null;
    world.mindSpin.dragging.set(0);
  };

  const intro = (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-100px" }}
      className={
        live
          ? // window-seat glass (Journey's pattern) — the words must read over the shells
            "mind-intro-card max-w-[560px] rounded-xl border border-ink/10 bg-bg/70 p-7 backdrop-blur-sm sm:p-8"
          : "max-sm:order-first"
      }
      data-mind-no-drag
    >
      <h1 className="t-display">{MIND.title}</h1>

      <div className="mt-7 flex flex-col gap-5">
        {MIND.intro.map((p) => (
          <p key={p} className="t-body text-ink">
            {p}
          </p>
        ))}
      </div>

      <button
        onClick={() => {
          const next = !open;
          setOpen(next);
          // the panel unsticks to read in full — land the reader at the section top
          // (through Lenis — native smooth scrollIntoView stalls against its RAF)
          if (next && live)
            requestAnimationFrame(() => {
              const section = document.getElementById("mind");
              if (!section) return;
              const lenis = (window as unknown as {
                __lenis?: { scrollTo: (target: HTMLElement) => void };
              }).__lenis;
              if (lenis) lenis.scrollTo(section);
              else section.scrollIntoView({ behavior: "smooth" });
            });
        }}
        aria-expanded={open}
        className="mt-8 inline-flex min-h-11 items-center gap-2.5 rounded-full border border-accent px-6 py-2.5 t-label text-accent transition-colors hover:bg-accent-soft"
      >
        <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
        {open ? `${MIND.readLess} −` : `${MIND.readMore} +`}
      </button>
    </motion.div>
  );

  const article = (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="overflow-hidden"
        >
          <article ref={articleRef} className="mx-auto max-w-[68ch] pt-16">
            {/* the read system's header — derived, the words below stay verbatim */}
            <p className="mb-14 text-center t-label">
              {CHAPTERS.length} chapters · about {READ_MIN} min
            </p>
            {CHAPTERS.map((ch, i) => (
              <motion.section
                key={ch.title}
                id={`mind-ch-${i}`}
                data-ch={i}
                variants={chapterStagger}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-80px" }}
                className="mt-24 scroll-mt-24 first:mt-0"
              >
                {/* chapter opening — a book page: centered numeral over the title */}
                <motion.div variants={reveal} className="flex items-center gap-4">
                  <span className="h-px flex-1 bg-divider" />
                  <span className="t-label text-accent">{ROMAN[i]}</span>
                  <span className="h-px flex-1 bg-divider" />
                </motion.div>
                <motion.h3 variants={reveal} className="t-topic mb-8 mt-6 text-center">
                  {ch.title}
                </motion.h3>

                {ch.blocks.map((block, j) =>
                  block.type === "pull" ? (
                    // the one set-piece — a breathing dot over the line that stays
                    <motion.figure key={j} variants={reveal} className="my-20 text-center">
                      <span className="animate-soft-breath mx-auto mb-8 block h-1.5 w-1.5 rounded-full bg-accent" />
                      <blockquote className="t-topic italic">{block.text}</blockquote>
                    </motion.figure>
                  ) : (
                    <motion.p key={j} variants={reveal} className="mb-6 t-body text-ink">
                      {block.text}
                    </motion.p>
                  ),
                )}

                {i < CHAPTERS.length - 1 && <Ornament className="mt-20" />}
              </motion.section>
            ))}

            {/* closing ornament — the account folds shut the way it opened */}
            <Ornament className="mt-20" />
            <button
              onClick={() => setOpen(false)}
              className="mx-auto mt-10 block rounded-full border border-border px-6 py-2.5 t-label transition-colors hover:border-accent hover:text-accent"
            >
              {MIND.readLess} −
            </button>
          </article>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!live) {
    return (
      // the ref rides BOTH branches: useScroll throws on a null target, and the
      // first render is always the off-tier one (tier upgrades after mount)
      <section ref={sectionRef} id="mind" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
        <SectionLabel>The mind</SectionLabel>
        <div className="grid items-center gap-12 sm:grid-cols-[320px_1fr]">
          <motion.div
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="flex flex-col items-center sm:order-first"
          >
            <Rings />
            <p className="mt-6 max-w-[260px] text-center t-label italic">
              {MIND.ringsCaption}
            </p>
          </motion.div>
          {intro}
        </div>
        {article}
      </section>
    );
  }

  return (
    // v35: 320vh — the body scan needs room to breathe (four phases)
    <section ref={sectionRef} id="mind" className="relative min-h-[280vh] px-6 sm:min-h-[320vh]">
      {/* holds while you pass inward through the layers; unsticks to read.
          Stays positioned in BOTH states so LayerLabels resolves against this
          full-width wrapper, not the 200vh section. */}
      <div
        className={`mind-stage ${open ? "relative" : "sticky top-0 cursor-grab active:cursor-grabbing"} touch-pan-y`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="mind-intro-region relative mx-auto max-w-[920px] py-20 md:py-32">
          <SectionLabel>The mind</SectionLabel>
          {intro}
        </div>
        {/* outside the 920 container on purpose: the brain rides at halfW*0.5
            of the frustum, so a container-relative right-% left the words
            dangling beside the intro card on wide screens — anchor to the
            viewport and they sit over the brain's right side at every width */}
        <LayerLabels scan={scan} />
      </div>
      <div className="relative mx-auto max-w-[920px] pb-28">
        {/* outside the fold's overflow-hidden so it can stick and overhang */}
        {open && <ChapterRail target={articleRef} />}
        {article}
      </div>
    </section>
  );
}
