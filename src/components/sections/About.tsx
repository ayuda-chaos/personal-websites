"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { ABOUT, ABOUT_PULL, ABOUT_TITLE, NAME, LOCATION, NOW_UPDATED, HERO_ART_CAPTION } from "@/lib/content";
import { CollageCard } from "@/components/CollageCard";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.14 } } };

/**
 * The notecard and the story (2026-07-11 redesign, owner-requested — the
 * full-page cream letter read flat). The site's one light moment is now a
 * small held artifact: a cream conviction card that stays with you (sticky)
 * while the story reads in the dark room beside it. Words verbatim.
 */
export function About() {
  return (
    <section id="about" className="mx-auto max-w-[920px] px-6 py-28 sm:py-36">
      <SectionLabel>About</SectionLabel>
      <motion.h2
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="mb-14 t-display"
      >
        {ABOUT_TITLE}
      </motion.h2>

      <div className="grid gap-12 lg:grid-cols-[320px_1fr] lg:gap-16">
        {/* the conviction card — the one light thing, held while you read */}
        <div>
          <motion.aside
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="letter relative -rotate-1 rounded-md bg-[#F3EDE1] px-7 py-8 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.65)] lg:sticky lg:top-28"
          >
            {/* print hairline */}
            <div className="pointer-events-none absolute inset-2.5 rounded-sm border border-[#191714]/10" />
            <div className="relative flex flex-col gap-6">
              <p className="t-label tracking-wide">
                {LOCATION} · {NOW_UPDATED}
              </p>
              <p className="t-topic italic">{ABOUT_PULL}</p>
              <span className="animate-soft-breath h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
            </div>
          </motion.aside>

          {/* Full Circle — his college collage, moved home to the letter (2026-07-12) */}
          <motion.figure
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            className="mt-10 flex flex-col items-center"
          >
            <CollageCard />
            <figcaption className="t-label mt-4 italic">{HERO_ART_CAPTION}</figcaption>
          </motion.figure>
        </div>

        {/* the story — dark room, no panel */}
        {/* animate on mount: rooms open at their top (hub-and-spoke), and a
            stagger parent that mounts in-view never propagates whileInView */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-8"
        >
          {ABOUT.map((p, i) => (
            <motion.p
              key={p}
              variants={reveal}
              className={`t-body text-ink ${i === 0 ? "letter-first" : ""}`}
            >
              {p}
            </motion.p>
          ))}
          <motion.p variants={reveal} className="t-topic mt-2 self-end italic">
            — {NAME}
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}
