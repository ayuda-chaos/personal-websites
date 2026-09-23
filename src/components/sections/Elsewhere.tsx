"use client";

import { motion } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { BOOKING, ELSEWHERE, ELSEWHERE_TITLE } from "@/lib/content";
import BookingDesk from "@/components/BookingDesk";

const container = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };

/** The doorstep: the appointment desk leads, the links wait quietly beneath. */
export function Elsewhere() {
  return (
    <section id="links" className="room-reading mx-auto max-w-[1080px] px-6 py-20 md:py-36">
      <SectionLabel>Elsewhere</SectionLabel>

      <motion.h1
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="mb-9 t-display md:mb-12"
      >
        {ELSEWHERE_TITLE}
      </motion.h1>

      {/* animate on mount — stagger parents that mount in-view never
          propagate whileInView (rooms open at their top) */}
      <motion.div variants={container} initial="hidden" animate="visible">
        <motion.div variants={reveal}>
          <BookingDesk />
        </motion.div>

        <motion.div variants={reveal} className="desk-social-row">
          <span className="desk-social-kicker">{BOOKING.socialLead}</span>
          {ELSEWHERE.map((link) => (
            <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer">
              {link.name}
            </a>
          ))}
        </motion.div>
      </motion.div>
    </section>
  );
}
