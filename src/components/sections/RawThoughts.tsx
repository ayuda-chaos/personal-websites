"use client";

import { useEffect, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useSpring,
  useTime,
  useTransform,
} from "framer-motion";
import { EASE, reveal } from "@/lib/motion";
import { SectionLabel } from "@/components/sections/SectionLabel";
import { RAW_THOUGHTS, THOUGHTS_TITLE } from "@/lib/content";
import { useWorld } from "@/components/world/WorldProvider";
import type { RawThought } from "@/types";

// Art-directed scatter for the floating field (sm+). Clustered so the glass panels
// gently overlap and layer. Deterministic (no Math.random) → no hydration mismatch.
const FIELD = [
  { top: 1, left: 3, w: 320 }, // On Love
  { top: 9, left: 50, w: 320 }, // On Mind
  { top: 18, left: 30, w: 220 }, // aphorism · desire
  { top: 24, left: 60, w: 300 }, // On Awareness
  { top: 31, left: 4, w: 300 }, // On Knowing Yourself
  { top: 40, left: 38, w: 290 }, // On Consciousness and AI
  { top: 47, left: 12, w: 300 }, // On Freedom
  { top: 54, left: 56, w: 250 }, // efficiency
  { top: 62, left: 30, w: 250 }, // pot of clay
  { top: 67, left: 4, w: 220 }, // obstacles
  { top: 72, left: 48, w: 220 }, // participation
  { top: 79, left: 22, w: 260 }, // egg
  { top: 85, left: 55, w: 220 }, // words compressed
  { top: 91, left: 6, w: 320 }, // On the Search
];

// Three depth bands — nearer thoughts drift more and slide faster past you.
const DEPTH = [1.4, 1, 0.65];

/** A floating glass thought-box — its cover carries the bold title. */
function Card({ t, dimmed, onClick }: { t: RawThought; dimmed: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`raw-thought-card group block w-full rounded-2xl border border-ink/[0.12] bg-ink/[0.05] p-5 text-left shadow-[0_18px_40px_-24px_rgba(0,0,0,0.7)] backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:border-accent/50 hover:bg-ink/[0.08] hover:shadow-[0_0_48px_-10px_rgba(199,120,87,0.5)] focus-visible:border-accent/50 focus-visible:shadow-[0_0_48px_-10px_rgba(199,120,87,0.5)] sm:p-7 ${
        dimmed ? "pointer-events-none opacity-30" : "opacity-100"
      }`}
    >
      {t.title ? (
        <>
          <h3 className="t-topic">{t.title}</h3>
          <p className="mt-3 line-clamp-2 t-label text-ink-soft">
            {t.short}
          </p>
          <span className="mt-4 block t-label transition-colors group-hover:text-accent">
            read +
          </span>
        </>
      ) : (
        <p className="t-body font-medium italic text-ink">
          {t.short}
        </p>
      )}
    </button>
  );
}

/**
 * One drifting thought. Deterministic per-card sine drift, damped by attention:
 * hovering collapses this card to rest; selecting any card stills the whole
 * world (shared `stillness`, which the particle field also listens to).
 */
function FloatingCard({
  t,
  i,
  dimmed,
  onSelect,
}: {
  t: RawThought;
  i: number;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const world = useWorld();
  const time = useTime();
  const live = world.tier !== "off";
  const [hovered, setHovered] = useState(false);

  const depth = DEPTH[i % 3];
  const dur = 11 + (i % 5);
  const phase = (i % 6) * 1.7;
  const dir = i % 2 ? 1 : -1;
  const fx = dir * (6 + (i % 3) * 3);
  const fy = -(8 + (i % 4) * 3);

  const hoverAmp = useSpring(1, { stiffness: 120, damping: 26 });
  useEffect(() => {
    hoverAmp.set(hovered ? 0 : 1);
  }, [hovered, hoverAmp]);

  const parallax = useTransform(
    world.progress.thoughts,
    [0, 1],
    [70 * depth, -70 * depth],
  );
  const x = useTransform(() => {
    const amp = hoverAmp.get() * (1 - world.stillness.get());
    return Math.sin((time.get() / 1000) * ((Math.PI * 2) / dur) + phase) * fx * amp;
  });
  const y = useTransform(() => {
    const amp = hoverAmp.get() * (1 - world.stillness.get());
    return (
      parallax.get() +
      Math.sin((time.get() / 1000) * ((Math.PI * 2) / dur) + phase + 1.7) * fy * amp
    );
  });
  // no rotate in the drift: rotated drifting text rasterizes soft
  return (
    <motion.div
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className="absolute focus-within:z-10 hover:z-10"
      style={{
        top: `${FIELD[i].top}%`,
        left: `${FIELD[i].left}%`,
        width: FIELD[i].w,
        maxWidth: "80vw",
        zIndex: 3 - (i % 3),
        ...(live ? { x, y } : {}),
      }}
    >
      <Card t={t} dimmed={dimmed} onClick={onSelect} />
    </motion.div>
  );
}

/**
 * My raw thoughts — a field of floating glass boxes (the owner's verbatim writing).
 * They drift at three depths like thoughts; attending to one stills the whole
 * field — the site's observer motif: attention collapses the wave.
 */
export function RawThoughts() {
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected !== null ? RAW_THOUGHTS[selected] : null;
  const world = useWorld();

  // Reading one thought stills the world — cards and particle field alike.
  useEffect(() => {
    if (world.tier === "off") return;
    const a = animate(world.stillness, selected !== null ? 1 : 0, {
      duration: 1.2,
      ease: EASE,
    });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    if (selected === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  return (
    <section id="thoughts" className="room-reading px-6 py-20 md:py-36">
      <div className="mx-auto max-w-[920px]">
        <SectionLabel>Thoughts</SectionLabel>
        <motion.div
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
        >
          <h1 className="t-display">{THOUGHTS_TITLE}</h1>
          <p className="mt-4 mb-10 t-label md:mb-14">
            unedited — click a thought to read it fully
          </p>
        </motion.div>
      </div>

      {/* Desktop: the floating field. Selection stills it. */}
      <div className="relative mx-auto hidden min-h-[135vh] max-w-[1100px] sm:block">
        {RAW_THOUGHTS.map((t, i) => (
          <FloatingCard
            key={i}
            t={t}
            i={i}
            dimmed={selected !== null && selected !== i}
            onSelect={() => setSelected(i)}
          />
        ))}
      </div>

      {/* Mobile: a clean single-column stack. */}
      <div className="raw-thought-mobile mx-auto flex max-w-[920px] flex-col gap-5 sm:hidden">
        {RAW_THOUGHTS.map((t, i) => (
          <Card key={i} t={t} dimmed={false} onClick={() => setSelected(i)} />
        ))}
      </div>

      {/* Reading view — the field stills behind, the thought opens in full. */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            onClick={() => setSelected(null)}
            data-lenis-prevent
            className="thought-reading-view fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-bg/80 px-6 py-20 backdrop-blur-xl sm:py-28"
          >
            <motion.article
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 18, opacity: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[680px]"
            >
              {active.title && (
                <h2 className="mb-8 t-topic">{active.title}</h2>
              )}
              {active.full ? (
                active.full.map((p, i) => (
                  <p key={i} className="mb-5 t-body">
                    {p}
                  </p>
                ))
              ) : (
                <p className="t-topic italic">{active.short}</p>
              )}
              <button
                onClick={() => setSelected(null)}
                className="mt-12 t-label transition-colors hover:text-accent"
              >
                ← back to the field
              </button>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
