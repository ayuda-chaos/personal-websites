"use client";

import { useSyncExternalStore } from "react";
import { DAILY_THOUGHTS, ESSAY_DOOR_TITLE, THOUGHT_CARD } from "@/lib/content";

/**
 * Tonight's thought (v11; v12: the 30-day pool + the professional card):
 * one entry from DAILY_THOUGHTS per day — the 14 raw thoughts verbatim plus
 * owner-editable drafts — with a DAY n/N chip proving the rotation. Upright
 * professional type (owner: "not italic"). Clicking the thought opens the
 * raw-thoughts room; the essay line opens /essay.
 *
 * Day rotation is hydration-safe (the repo's clock rule): the server and the
 * hydration render use index 0; the real day index applies right after mount
 * via useSyncExternalStore's client snapshot.
 */

const noop = () => () => {};
let cachedDay: number | undefined;
function daySnapshot(): number {
  if (cachedDay === undefined) {
    cachedDay = Math.floor(Date.now() / 86_400_000);
  }
  return cachedDay;
}

export function ThoughtCard() {
  const day = useSyncExternalStore(noop, daySnapshot, () => 0);
  const idx = day % DAILY_THOUGHTS.length;
  const thought = DAILY_THOUGHTS[idx];
  return (
    <aside className="thought-wrap rise rise-3" aria-label={THOUGHT_CARD.eyebrow}>
      <div className="thought-card">
        <div className="thought-card-head">
          <p className="thought-card-eyebrow">{THOUGHT_CARD.eyebrow}</p>
          <span className="thought-card-day">
            day {idx + 1}/{DAILY_THOUGHTS.length}
          </span>
        </div>
        <a className="thought-card-main" href="#thoughts">
          {thought.title && <strong>{thought.title}</strong>}
          <p>{thought.text}</p>
          <span>{THOUGHT_CARD.open}</span>
        </a>
        <a
          className="thought-card-essay"
          href="/essay"
          aria-label={`${THOUGHT_CARD.read} ${ESSAY_DOOR_TITLE}`}
        >
          <p>
            <span>{THOUGHT_CARD.essay}</span>
            {ESSAY_DOOR_TITLE}
          </p>
          <span className="thought-card-essay-action">{THOUGHT_CARD.read}</span>
        </a>
      </div>
    </aside>
  );
}
