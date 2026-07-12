"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { ELSEWHERE, ELSEWHERE_TITLE } from "@/lib/content";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };

/** Tactile pill links out. */
export function Elsewhere() {
  return (
    <section id="links" className="mx-auto max-w-[920px] px-6 py-28 sm:py-36">
      <SectionLabel>Elsewhere</SectionLabel>

      <motion.h2
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="mb-12 t-display"
      >
        {ELSEWHERE_TITLE}
      </motion.h2>

      {/* animate on mount — stagger parents that mount in-view never
          propagate whileInView (rooms open at their top) */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="visible"
        className="flex flex-wrap gap-3"
      >
        {ELSEWHERE.map((link) => (
          <motion.a
            key={link.name}
            variants={reveal}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-lg border border-border px-8 py-4 text-[16px] text-ink-soft transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent focus-visible:border-accent"
          >
            {link.name}
            <span className="ml-1.5 inline-block -translate-x-1 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
              ↗
            </span>
          </motion.a>
        ))}
      </motion.div>
    </section>
  );
}
