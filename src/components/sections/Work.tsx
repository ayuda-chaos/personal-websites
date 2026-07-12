"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { WORK, WORK_LABEL, WORK_TITLE, WORK_INTRO } from "@/lib/content";
import type { WorkItem } from "@/types";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };
const ROMAN = ["I", "II", "III", "IV", "V"];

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
 * The plates — each build presented as a framed technical plate: double
 * hairline frame, a roman plate number (a real sequence), an engraved caption.
 * Still no metrics, no pitch; the framing carries the conviction.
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
        className="flex flex-col gap-8"
      >
        {WORK.map((item, i) => (
          <motion.article
            key={item.name}
            variants={reveal}
            className="relative rounded-sm border border-border p-8 transition-colors hover:border-ink/25 sm:p-10"
          >
            {/* double hairline — the plate's frame */}
            <div className="pointer-events-none absolute inset-1.5 rounded-[2px] border border-border/50" />

            <header className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div>
                <span className="t-label tracking-wide">Plate {ROMAN[i]}</span>
                <h3 className="mt-1 t-topic">{item.name}</h3>
              </div>
              <Status status={item.status} />
            </header>

            <p className="relative mt-5 t-body">{item.description}</p>

            <p className="relative mt-6 border-t border-divider pt-4 t-label italic">
              {item.forWhom}
            </p>

            {item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative mt-3 inline-block t-label text-accent transition-colors hover:text-accent-hover"
              >
                {domain(item.url)} ↗
              </a>
            )}
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}
