import {
  HERO_WELCOME,
  HERO_ART_CAPTION,
  HERO_META,
  HERO_SCROLL,
} from "@/lib/content";
import { CollageCard } from "@/components/CollageCard";
import { Pulse } from "@/components/Pulse";
import { HouseMemory } from "@/components/HouseMemory";
import { CompanionSlot } from "@/components/CompanionSlot";

export function Hero() {
  // The thesis word turns italic — "a home, not a pitch deck" — one humanist
  // move inside the one-font discipline. Styling only; the string stays verbatim.
  const words = HERO_WELCOME.split(" ");
  const lastWord = words.pop();
  return (
    <section id="hero" className="relative flex min-h-screen flex-col justify-center overflow-hidden px-6 py-24 lg:pb-16 lg:pt-40">
      <div className="mx-auto w-full max-w-[1000px]">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_minmax(280px,320px)] lg:gap-20">
          {/* Left — the welcome */}
          <div>
            <h1 className="rise rise-1 max-w-[13ch] font-display text-[clamp(38px,7vw,76px)] font-semibold leading-[1.06] tracking-[-0.025em] text-ink">
              {words.join(" ")} <em>{lastWord}</em>
            </h1>
            <div className="rise rise-2 mt-8 flex items-center gap-4">
              <Pulse />
              <span className="t-label">{HERO_META}</span>
            </div>
            <HouseMemory />
          </div>

          {/* Right — the collage, a 3D card that leans as you look */}
          <figure className="relative flex flex-col items-center">
            <CollageCard />
            <figcaption className="rise rise-3 t-label mt-4 italic">
              {HERO_ART_CAPTION}
            </figcaption>
          </figure>
        </div>

        <CompanionSlot />

        <div className="rise rise-4 mt-16 flex flex-col items-center gap-3 lg:mt-20">
          <span className="t-label italic">{HERO_SCROLL}</span>
          <span className="relative block h-10 w-px overflow-hidden bg-divider">
            <span className="animate-cue absolute inset-x-0 top-0 h-1/2 w-px bg-accent" />
          </span>
        </div>
      </div>
    </section>
  );
}
