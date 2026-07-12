"use client";

import { TOUR } from "@/lib/content";

/**
 * The founder's door offers a guide: this control hands the visitor to the
 * companion (CompanionSlot listens for the event — the __startMusic
 * cross-component pattern). Hidden below lg, where the companion never
 * mounts — no dead buttons.
 */
export function TourInvite() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("companion-tour"))}
      className="rise rise-4 group mt-12 hidden items-center gap-4 rounded border border-accent/40 px-5 py-3 text-left transition-colors hover:border-accent sm:flex"
    >
      <span>
        <span className="block text-[16px] font-semibold text-ink transition-colors group-hover:text-accent">
          {TOUR.label}
        </span>
        <span className="t-label block">{TOUR.sub}</span>
      </span>
      <span aria-hidden className="text-[18px] text-accent transition-transform group-hover:translate-x-1">
        →
      </span>
    </button>
  );
}
