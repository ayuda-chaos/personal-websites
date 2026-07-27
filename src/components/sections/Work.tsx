"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { WORK, WORK_LABEL, WORK_TITLE, WORK_INTRO } from "@/lib/content";
import type { WorkItem } from "@/types";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };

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

/**
 * A compact project index: one lead build followed by supporting work. Large
 * names and direct descriptions carry the hierarchy without pitch-deck chrome.
 */
export function Work() {
  return (
    <section id="work" className="mx-auto max-w-[920px] px-6 py-28 sm:py-36">
      <SectionLabel>{WORK_LABEL}</SectionLabel>

      <motion.div
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
      >
        <h2 className="t-display">{WORK_TITLE}</h2>
        <p className="mt-4 mb-12 t-body">{WORK_INTRO}</p>
      </motion.div>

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
            className={`group relative overflow-hidden rounded-2xl border border-border bg-[linear-gradient(145deg,rgba(255,250,242,0.055),rgba(255,250,242,0.012)_55%)] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-ink/25 hover:shadow-[0_24px_70px_-36px_rgba(229,138,99,0.55)] sm:p-9 ${
              i === 0 ? "md:col-span-2" : ""
            }`}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-accent/[0.08] blur-3xl transition-transform duration-500 group-hover:scale-125"
            />

            <header className="relative flex items-center justify-between gap-6 border-b border-divider pb-5">
              <span className="font-mono text-[11px] font-semibold tabular-nums tracking-[0.12em] text-ink-faint">
                0{i + 1} / 0{WORK.length}
              </span>
              <Status status={item.status} />
            </header>

            <div className={`relative mt-7 ${i === 0 ? "md:grid md:grid-cols-[0.72fr_1.28fr] md:gap-12" : ""}`}>
              <h3 className={`${i === 0 ? "text-[clamp(34px,5vw,64px)]" : "text-[30px]"} font-bold leading-[0.98] tracking-[-0.05em] text-ink`}>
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
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 t-label text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      {domain(item.url)} <span aria-hidden>↗</span>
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
