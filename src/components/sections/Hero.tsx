import {
  HERO_WELCOME,
  HERO_META,
  HERO_SCROLL,
  NOW,
  ELSEWHERE,
} from "@/lib/content";
import { Pulse } from "@/components/Pulse";
import { HouseMemory } from "@/components/HouseMemory";
import { TourInvite } from "@/components/TourInvite";

export function Hero() {
  // The thesis word turns italic — "a home, not a pitch deck" — one humanist
  // move inside the one-font discipline. Styling only; the string stays verbatim.
  const words = HERO_WELCOME.split(" ");
  const lastWord = words.pop();
  return (
    <section id="hero" className="relative flex min-h-screen flex-col justify-center overflow-hidden px-6 py-24 sm:pt-48 lg:pb-16 lg:pt-40">
      <div className="mx-auto w-full max-w-[1000px]">
        {/* the welcome — the right side of the stage belongs to the companion */}
        <div className="max-w-[640px]">
            <h1 className="rise rise-1 max-w-[13ch] font-display text-[clamp(38px,7vw,76px)] font-semibold leading-[1.06] tracking-[-0.025em] text-ink">
              {words.join(" ")} <em>{lastWord}</em>
            </h1>
            <div className="rise rise-2 mt-8 flex items-center gap-4">
              <Pulse />
              <span className="t-label">{HERO_META}</span>
            </div>
            <HouseMemory />

            {/* the founder's line — factual, not a pitch. A stratum break above:
                identity ends, the work begins */}
            <p className="rise rise-3 t-body mt-10 max-w-[40ch] text-ink">{NOW.status}</p>

            {/* the doorstep, brought to the door — one stratum with the work */}
            <div className="rise rise-3 mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
              {ELSEWHERE.map((l, i) => (
                <span key={l.name} className="flex items-center gap-x-2">
                  {i > 0 && (
                    <span aria-hidden className="text-ink-faint">
                      ·
                    </span>
                  )}
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="t-label transition-colors hover:text-accent"
                  >
                    {l.name}
                  </a>
                </span>
              ))}
            </div>

            <TourInvite />

            {/* the quiet continue-marker, on the column's spine */}
            <div className="rise rise-4 mt-12 flex flex-col items-start gap-3">
              <span className="t-label italic">{HERO_SCROLL}</span>
              <span className="relative ml-[2px] block h-10 w-px overflow-hidden bg-divider">
                <span className="animate-cue absolute inset-x-0 top-0 h-1/2 w-px bg-accent" />
              </span>
            </div>
        </div>
      </div>
    </section>
  );
}
