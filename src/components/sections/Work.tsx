"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { animate, motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { WORK, WORK_LABEL, WORK_TITLE, WORK_INTRO, WORK_LEAD } from "@/lib/content";
import { ARUVINDU, ARUVINDU_LEAD } from "@/lib/aruvindu";
import { AvInline, lengthLabel } from "@/components/AvInline";
import { useWorld } from "@/components/world/WorldProvider";
import type { WorkItem } from "@/types";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };
// teardown's state-to-state curve — the arc turns between pieces
const TURN_EASE = [0.65, 0, 0.35, 1] as const;

function Status({ status }: { status: WorkItem["status"] }) {
  if (status === "building") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-sm border border-accent/60 px-2.5 py-1 t-label text-accent">
        <span className="now-dot h-1 w-1 rounded-full bg-accent" />
        building
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-sm border border-border px-2.5 py-1 t-label">
      shipped
    </span>
  );
}

function domain(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const LENGTH = lengthLabel(WORK_LEAD.length, ARUVINDU.parts.length, ARUVINDU.minutes);

/**
 * AruVindu — the main work (v36). Not a plate: an unboxed lead hung from one
 * gold point (the Bindu his text names) with a thread down its edge, so it
 * reads as the source the four plates below come from. Every sentence in it
 * is his, found verbatim in src/lib/aruvindu.ts; only the small labels are
 * WORK_LEAD drafts. `stop` makes it the exhibition's first stop (focus 0).
 */
function AruvinduLead({ stop }: { stop?: number }) {
  const { lede, mission } = ARUVINDU_LEAD;
  return (
    <article className="av-lead" data-wstop={stop} aria-labelledby="av-lead-name">
      <span className="av-point" aria-hidden />
      <h2 id="av-lead-name" className="t-display av-lead-name">
        {WORK_LEAD.name}
      </h2>
      <p className="av-tagline">{ARUVINDU.tagline}</p>
      {lede && (
        <p className="t-body av-lead-lede">
          <AvInline text={lede} />
        </p>
      )}
      {mission && (
        <p className="av-lead-mission">
          <AvInline text={mission} />
        </p>
      )}
      <div className="av-acts">
        <Link href="/aruvindu" className="av-cta">
          <span className="av-cta-mark" aria-hidden />
          {WORK_LEAD.read}
        </Link>
        <span className="t-label">{LENGTH}</span>
      </div>
      <details className="av-contents">
        <summary>{WORK_LEAD.contents}</summary>
        <ol>
          {ARUVINDU.parts.map((p) => (
            <li key={p.id}>
              <Link href={`/aruvindu#${p.id}`}>
                <span className="av-rail-num">{p.numeral ?? ""}</span>
                <span>{p.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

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
  const live = world.tier !== "off";
  const [active, setActive] = useState(0);

  // every visit opens on the first piece
  useEffect(() => {
    world.workFocus.set(0);
  }, [world]);

  useEffect(() => {
    if (!live) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.wstop);
          setActive(i);
          animate(world.workFocus, i, { duration: 1.4, ease: TURN_EASE });
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    document.querySelectorAll("[data-wstop]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [live, world]);

  if (live) {
    return (
      <section id="work" className="work-live relative px-6">
        <div className="mx-auto max-w-[1080px] py-20 md:py-32">
          <SectionLabel>{WORK_LABEL}</SectionLabel>
          <motion.div variants={reveal} initial="hidden" animate="visible" className="max-w-[520px]">
            <h1 className="t-display">{WORK_TITLE}</h1>
            <p className="mt-4 t-body">{WORK_INTRO}</p>
          </motion.div>
          <div className="work-gallery-space" aria-hidden />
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
                <h3 className="mt-5 t-topic">{item.name}</h3>
                <p className="mt-4 t-body">{item.description}</p>
                <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-divider pt-4">
                  <p className="max-w-[360px] t-label text-ink-soft">{item.forWhom}</p>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full border border-border px-4 t-label text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      <span className="break-all">{domain(item.url)}</span> <span aria-hidden>↗</span>
                    </a>
                  )}
                </div>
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

            <div className={`relative mt-7 ${i === 0 ? "md:grid md:grid-cols-[0.72fr_1.28fr] md:gap-12" : ""}`}>
              <h3 className="t-topic work-project-title">
                {item.name}
              </h3>
              <div className={i === 0 ? "mt-6 md:mt-0" : "mt-6"}>
                <p className="t-body">{item.description}</p>
                <div className="mt-7 flex flex-wrap items-end justify-between gap-4 border-t border-divider pt-4">
                  <p className="max-w-[420px] t-label text-ink-soft">{item.forWhom}</p>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full border border-border px-4 t-label text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      <span className="break-all">{domain(item.url)}</span> <span aria-hidden>↗</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}
