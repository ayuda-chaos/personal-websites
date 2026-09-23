"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import {
  WRITINGS,
  WRITING_TITLE,
  ESSAY_DOOR_TITLE,
  ESSAY_DOOR_SUB,
  WRITING_MORE_URL,
} from "@/lib/content";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.1 } } };

/**
 * The library — an open book on the desk, then the index.
 * (2026-07-11 redesign, owner-requested: the vertical book spines clipped
 * long titles and read sideways; every word here now sits horizontal.)
 * One layout for every tier and every width.
 */
export function Writing() {
  return (
    <section id="writing" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
      <SectionLabel>Selected writing</SectionLabel>
      <motion.h1
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="mb-9 t-display md:mb-12"
      >
        {WRITING_TITLE}
      </motion.h1>

      {/* the open book — the featured essay lives on-site; the center
          hairline is the book's gutter */}
      <motion.div
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
      >
        <Link
          href="/essay"
          className="group grid overflow-hidden rounded-md border border-border bg-ink/[0.03] transition-colors hover:border-accent/70 md:grid-cols-[1.1fr_1fr]"
        >
          <div className="flex flex-col justify-between gap-6 p-5 sm:p-8">
            <span className="t-label text-accent">Featured · read on-site</span>
            <span className="t-topic writing-feature-title text-ink transition-colors group-hover:text-accent">
              {ESSAY_DOOR_TITLE}
            </span>
          </div>
          <div className="flex flex-col justify-between gap-6 border-t border-border p-5 sm:p-8 md:border-l md:border-t-0">
            <p className="t-body italic">{ESSAY_DOOR_SUB}</p>
            <span className="t-label text-accent transition-colors group-hover:text-accent-hover">
              Read it here →
            </span>
          </div>
        </Link>
      </motion.div>

      {/* the index — every title horizontal, every word whole */}
      {/* animate on mount — stagger parents that mount in-view never
          propagate whileInView (rooms open at their top) */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="visible"
        className="mt-14"
      >
        {WRITINGS.map((w) => {
          const inner = (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <span className="t-body text-ink transition-colors group-hover:text-accent">
                  {w.title}
                </span>
                <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 t-label">
                  {w.tag}
                  {w.url && " ↗"}
                </span>
              </div>
              {w.excerpt && <p className="mt-2 t-label writing-excerpt">{w.excerpt}</p>}
            </>
          );
          return w.url ? (
            <motion.a
              key={w.title}
              variants={reveal}
              href={w.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block border-b border-border py-6 transition-colors first:border-t"
            >
              {inner}
            </motion.a>
          ) : (
            <motion.div
              key={w.title}
              variants={reveal}
              className="group border-b border-border py-6 first:border-t"
            >
              {inner}
            </motion.div>
          );
        })}
      </motion.div>

      <div className="mt-8 text-right">
        <a
          href={WRITING_MORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center t-label text-accent transition-colors hover:text-accent-hover"
        >
          More on Substack →
        </a>
      </div>
    </section>
  );
}
