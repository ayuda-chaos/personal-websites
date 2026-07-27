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
 * v22 — the founder readout (2026-07-25, owner: "remove theme of letter…
 * about the founder… super intelligence section kind of vibe… we already
 * have but we are trying to understand and give it form"). The cream letter
 * is gone; the held artifact is now one of the site's gold-hairline glass
 * instruments (the v20 recipe) reading the founder like a signal — thesis in
 * the display voice, channels derived from his own paragraphs, and one
 * channel (FORM) that deliberately never resolves: the home field's lacuna
 * gesture at DOM scale. The story reads plain in the dark room beside it;
 * Full Circle sits under the plate (owner, 2026-07-26 — which is why the
 * plate is NOT sticky: a sticky plate is what the in-flow collage used to
 * slide over). Words verbatim.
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

      <div className="grid gap-12 lg:grid-cols-[340px_1fr] lg:gap-16">
        {/* the founder readout, with Full Circle under it (owner, 2026-07-26:
            "move this to down of boxes… not written at bottom"). NOT sticky —
            a sticky plate is what let the in-flow collage slide over it. */}
        <div>
          <motion.aside
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="about-inst relative"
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
                <li key={c.k} className={c.v === "—" ? "is-lacuna" : undefined}>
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
            className="mt-10 flex flex-col items-center"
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
          className="flex flex-col gap-8"
        >
          {ABOUT.map((p) => (
            <motion.p key={p} variants={reveal} className="t-body text-ink">
              {p}
            </motion.p>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
