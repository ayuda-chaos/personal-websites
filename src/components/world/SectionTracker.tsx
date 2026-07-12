"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useScroll, type MotionValue } from "framer-motion";
import { SECTION_IDS, useWorld, type SectionId } from "./WorldProvider";

/**
 * Pipes each section's scroll progress into the world's MotionValues.
 * Sections keep their existing `id`s — no wiring inside section files.
 * Framer re-measures on resize/fold-outs, so all values stay progress-based.
 */
function TrackOne({ id, mv }: { id: SectionId; mv: MotionValue<number> }) {
  const ref = useRef<HTMLElement | null>(null);
  // Mounted only after the element was found, so this always resolves.
  useLayoutEffect(() => {
    ref.current = document.getElementById(id);
  }, [id]);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  useEffect(() => {
    mv.set(scrollYProgress.get());
    const off = scrollYProgress.on("change", (v) => mv.set(v));
    return () => {
      off();
      // the room left the stage — its scene must not linger at stale progress
      mv.set(0);
    };
  }, [scrollYProgress, mv]);
  return null;
}

export function SectionTracker() {
  const world = useWorld();
  const [found, setFound] = useState<SectionId[]>([]);
  useEffect(() => {
    let raf = 0;
    const scan = () => {
      // rAF: let React commit the new view's DOM first (hash router in Views.tsx)
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() =>
        setFound(SECTION_IDS.filter((id) => document.getElementById(id) !== null)),
      );
    };
    scan();
    window.addEventListener("hashchange", scan);
    return () => {
      window.removeEventListener("hashchange", scan);
      cancelAnimationFrame(raf);
    };
  }, []);

  const { scrollY } = useScroll();
  useEffect(() => {
    world.scrollY.set(scrollY.get());
    return scrollY.on("change", (v) => world.scrollY.set(v));
  }, [scrollY, world]);

  return (
    <>
      {found.map((id) => (
        <TrackOne key={id} id={id} mv={world.progress[id]} />
      ))}
    </>
  );
}
