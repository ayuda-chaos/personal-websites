"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import {
  ABOUT,
  ABOUT_CHANNELS,
  ABOUT_PLATE_LABEL,
  ABOUT_PULL,
  ABOUT_TITLE,
  LOCATION,
  NOW_UPDATED,
  HERO_ART_CAPTION,
} from "@/lib/content";
import { CollageCard } from "@/components/CollageCard";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.14 } } };

/**
 * v22 — the founder readout: one of the site's gold-hairline glass instruments
 * reading the founder like a signal (thesis in the display voice, channels in
 * his own words, one channel — FORM — that deliberately never resolves: the
 * home field's lacuna at DOM scale).
 *
 * v34 — his own rewrite (nine paragraphs, verbatim). The story reads as an
 * essay: the first paragraph is the lede in the display voice, the last one
 * closes the room under a hairline. The readout and Full Circle share ONE rail
 * (`.about-rail`) that sticks beside the long story at tall viewports — they
 * travel together, so the collage can never slide over the plate (the bug
 * that made the plate non-sticky in 2026-07-26).
 */
export function About() {
  const last = ABOUT.length - 1;
  return (
    <section id="about" className="room-reading mx-auto max-w-[920px] px-6 py-20 md:py-36">
      <SectionLabel>About</SectionLabel>
      <motion.h1
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="mb-9 t-display md:mb-14"
      >
        {ABOUT_TITLE}
      </motion.h1>

      <div className="about-layout">
        {/* the rail — readout + Full Circle travel together */}
        <div className="about-rail">
          <motion.aside
            variants={reveal}
            initial="hidden"
            animate="visible"
            className="about-inst about-readout relative"
          >
            <p className="about-inst-head">
              <span>{ABOUT_PLATE_LABEL}</span>
              <span>
                {LOCATION} · {NOW_UPDATED}
              </span>
            </p>
            <p className="about-inst-thesis">{ABOUT_PULL}</p>
            <ul className="about-inst-channels">
              {ABOUT_CHANNELS.map((c) => (
                <li key={c.k} className={c.open ? "is-lacuna" : undefined}>
                  <span>{c.k}</span>
                  <strong>{c.v}</strong>
                </li>
              ))}
            </ul>
          </motion.aside>

          {/* Full Circle — his college collage, under the readout */}
          <motion.figure
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            className="about-art flex flex-col items-center"
          >
            <CollageCard />
            <figcaption className="about-figcap">{HERO_ART_CAPTION}</figcaption>
          </motion.figure>
        </div>

        {/* the story — dark room, no panel */}
        {/* animate on mount: rooms open at their top (hub-and-spoke), and a
            stagger parent that mounts in-view never propagates whileInView */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="about-story"
        >
          {ABOUT.map((p, i) => (
            <motion.p
              key={p}
              variants={reveal}
              className={
                i === 0 ? "t-body about-lede" : i === last ? "t-body text-ink about-close" : "t-body text-ink"
              }
            >
              {p}
            </motion.p>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
