"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { animate, motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { AruvinduLead, PlateHead, Status } from "@/components/sections/WorkParts";
import { WorkGallery } from "@/components/sections/WorkGallery";
import { WORK, WORK_LABEL, WORK_TITLE, WORK_INTRO, WORK_LEAD } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };
// teardown's state-to-state curve — the arc turns between pieces
const TURN_EASE = [0.65, 0, 0.35, 1] as const;

// v37 — phones and portrait screens get the turning gallery. The second arm
// is the scene's own portrait test (WorkScene: aspect ≤ 1.1), so the DOM and
// the canvas can never disagree about which layout is on. Server snapshot
// false, like every client-only read in this repo.
const STAGED_MQ = "(max-width: 1023px), (max-aspect-ratio: 11/10)";
const subscribeStaged = (cb: () => void) => {
  const mq = window.matchMedia(STAGED_MQ);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const readStaged = () => window.matchMedia(STAGED_MQ).matches;

const scrollToCard = (i: number) => {
  const el = document.querySelector<HTMLElement>(`[data-wstop="${i}"]`);
  if (!el) return;
  const lenis = (window as unknown as {
    __lenis?: { scrollTo: (t: HTMLElement, o?: { offset?: number }) => void };
  }).__lenis;
  // native smooth scrollIntoView stalls against Lenis's RAF
  if (lenis) lenis.scrollTo(el, { offset: -window.innerHeight * 0.3 });
  else el.scrollIntoView({ behavior: "smooth", block: "center" });
};

/**
 * The work (v35, owner: "something extraordinary designer… not resume — we
 * are founder by itself, so just a thing we do and share"). With the world
 * running, the room is an EXHIBITION: the 3D gallery (world/scenes/WorkScene)
 * holds one sculpted piece per project, and this column is its wall text —
 * the card crossing the reading band animates `world.workFocus` and the arc
 * turns that piece to the front. No résumé anything: no dates, no roles, no
 * history rail — only the things made and shared. Without the canvas it's the
 * plain project plates, unchanged.
 *
 * v36: AruVindu leads both forms — the exhibition's stop 0 (its 3D piece
 * stands front at workFocus 0) — and the four projects follow under "Also
 * made and shared" (stops 1–4).
 */
export function Work() {
  const world = useWorld();
  const { workFocus } = world;
  const live = world.tier !== "off";
  const staged = useSyncExternalStore(subscribeStaged, readStaged, () => false);
  const [active, setActive] = useState(0);

  // every visit opens on the first piece. Keyed on the MotionValue, not on
  // `world`: the context object is rebuilt whenever any world state changes
  // (a late worldReady, say), and that used to yank the focus back to 0
  // mid-visit.
  useEffect(() => {
    workFocus.set(0);
  }, [workFocus]);

  // the wide exhibition: the card crossing the reading band turns its piece
  // to the front (the gallery drives workFocus from its own scroll instead)
  useEffect(() => {
    if (!live || staged) return;
    let turning: { stop: () => void } | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.wstop);
          setActive(i);
          turning?.stop();
          turning = animate(workFocus, i, { duration: 1.4, ease: TURN_EASE });
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    document.querySelectorAll("[data-wstop]").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      turning?.stop();
    };
  }, [live, staged, workFocus]);

  if (live && staged) return <WorkGallery />;

  if (live) {
    return (
      <section id="work" className="work-live relative px-6">
        <div className="mx-auto max-w-[1080px] py-20 md:py-32">
          <SectionLabel>{WORK_LABEL}</SectionLabel>
          <motion.div variants={reveal} initial="hidden" animate="visible" className="max-w-[520px]">
            <h1 className="t-display">{WORK_TITLE}</h1>
            <p className="mt-4 t-body">{WORK_INTRO}</p>
          </motion.div>
          {/* the plinth ticks — which piece stands front (wayfinding, not a
              ledger: no dates, no roles) */}
          <nav className="work-ticks" aria-label="Pieces">
            {[WORK_LEAD.name, ...WORK.map((w) => w.name)].map((name, i) => (
              <button
                key={name}
                type="button"
                onClick={() => scrollToCard(i)}
                className={`work-tick ${active === i ? "is-active" : ""}`}
                aria-current={active === i ? "true" : undefined}
                aria-label={name}
              >
                {i === 0 ? (
                  <span className="work-tick-point" aria-hidden />
                ) : (
                  <span className="tabular-nums">{String(i).padStart(2, "0")}</span>
                )}
                <span className="work-tick-name">{name}</span>
              </button>
            ))}
          </nav>
          <motion.div variants={reveal} initial="hidden" animate="visible">
            <AruvinduLead stop={0} />
          </motion.div>
          <h2 className="t-topic work-also">{WORK_LEAD.also}</h2>
          <ol className="work-stops">
            {WORK.map((item, i) => (
              <motion.li
                key={item.name}
                data-wstop={i + 1}
                variants={reveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-80px" }}
                className={`work-card ${active === i + 1 ? "is-active" : ""}`}
              >
                <header className="flex items-center justify-between gap-3 border-b border-divider pb-4">
                  <span className="t-label tabular-nums text-ink-faint">
                    {String(i + 1).padStart(2, "0")} / {String(WORK.length).padStart(2, "0")}
                  </span>
                  <Status status={item.status} />
                </header>
                <div className="mt-5">
                  <PlateHead item={item} />
                </div>
                <p className="mt-5 t-body">{item.description}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section id="work" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
      <SectionLabel>{WORK_LABEL}</SectionLabel>

      <motion.div
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
      >
        <h1 className="t-display">{WORK_TITLE}</h1>
        <p className="mt-4 mb-10 t-body md:mb-12">{WORK_INTRO}</p>
      </motion.div>

      <AruvinduLead />
      <h2 className="t-topic work-also work-also-static">{WORK_LEAD.also}</h2>

      {/* animate on mount — stagger parents that mount in-view never
          propagate whileInView (rooms open at their top) */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="visible"
        className="grid gap-4 md:grid-cols-2"
      >
        {WORK.map((item, i) => (
          <motion.article
            key={item.name}
            variants={reveal}
            className={`work-project group relative overflow-hidden rounded-xl border border-border bg-[linear-gradient(145deg,rgba(255,250,242,0.055),rgba(255,250,242,0.012)_55%)] p-5 transition-[border-color,box-shadow] duration-300 hover:border-ink/25 hover:shadow-[0_24px_70px_-36px_rgba(229,138,99,0.55)] sm:p-8 ${
              i === 0 ? "md:col-span-2" : ""
            }`}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-accent/[0.08] blur-3xl transition-transform duration-500 group-hover:scale-125"
            />

            <header className="relative flex items-center justify-between gap-3 border-b border-divider pb-5">
              <span className="t-label tabular-nums text-ink-faint">
                0{i + 1} / 0{WORK.length}
              </span>
              <Status status={item.status} />
            </header>

            {/* the same anatomy as every other form of the room: name, for
                whom, the link row — then the description */}
            <div className={`relative mt-7 ${i === 0 ? "md:grid md:grid-cols-[0.72fr_1.28fr] md:gap-12" : ""}`}>
              <div>
                <PlateHead item={item} titleClass="work-project-title" />
              </div>
              <p className={`t-body ${i === 0 ? "mt-6 md:mt-0" : "mt-6"}`}>{item.description}</p>
            </div>
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}
