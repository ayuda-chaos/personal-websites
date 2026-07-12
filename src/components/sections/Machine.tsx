"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { motion, useInView } from "framer-motion";
import { reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { ROBOT } from "@/lib/content";

// Client-only: it needs the browser (WebGL).
const Robot = dynamic(() => import("@/components/Robot").then((m) => m.Robot), {
  ssr: false,
  loading: () => <div className="h-[46vh] min-h-[320px]" />,
});

/** The thesis as a mechanic — a small AI that only knows what a human hands it. */
export function Machine() {
  // The GLB + second canvas only load once you approach; mounted once so the
  // robot never forgets what you taught it.
  const ref = useRef<HTMLElement>(null);
  const near = useInView(ref, { once: true, margin: "800px 0px" });

  return (
    <section ref={ref} id="machine" className="mx-auto max-w-[920px] px-6 py-28 sm:py-36">
      <SectionLabel>{ROBOT.eyebrow}</SectionLabel>

      <motion.div
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
      >
        <h2 className="t-display">An AI you can teach.</h2>
        <p className="mt-4 mb-14 max-w-lg t-body">
          {ROBOT.intro}
        </p>
      </motion.div>

      {/* the workbench — a cool spotlight pool under the machine */}
      <div className="relative">
        <div
          aria-hidden
          className="absolute inset-x-0 top-6 bottom-16 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(217,228,230,0.11),transparent_66%)]"
        />
        {near ? <Robot /> : <div className="h-[46vh] min-h-[320px]" />}
      </div>
    </section>
  );
}
