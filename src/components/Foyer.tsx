"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FOYER, ROOM_NAV } from "@/lib/content";
import { beginKnock, endKnock } from "@/components/world/homeBridge";
import type { RoomHash } from "@/types";

/**
 * The foyer (2026-07-23): knock the villa's door and it opens into the hall —
 * all seven rooms as lit doorways, AT-01 greeting you, the tour one chip away.
 * The house is the gateway, but only if you knock; every direct path stays.
 * Mounted in page.tsx OUTSIDE the keyed router (the DiveVeil rule) so it
 * survives the hash flip it causes. Owns the whole knock sequence: the
 * `house-knock` event → HOME_KNOCK (scene swings the pivot door) → the
 * overlay; closing swings the door shut. Navigation is hash-only — the hub
 * router stays the single source of truth.
 */

const DOORS = ROOM_NAV.filter((room) => room.hash !== null);

function readLastRoom(): string | null {
  try {
    return localStorage.getItem("house-last-room");
  } catch {
    return null;
  }
}

export function Foyer() {
  const [open, setOpen] = useState(false);
  const [lastRoom, setLastRoom] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const close = useCallback(() => {
    setOpen(false);
    endKnock();
  }, []);

  // knock → the scene swings the door open → we step inside
  useEffect(() => {
    const knock = () => {
      beginKnock();
      timers.current.push(
        window.setTimeout(() => {
          setLastRoom(readLastRoom());
          setOpen(true);
          window.dispatchEvent(new CustomEvent("companion-greet"));
        }, 620),
      );
    };
    window.addEventListener("house-knock", knock);
    const saved = timers.current;
    return () => {
      window.removeEventListener("house-knock", knock);
      saved.forEach((t) => clearTimeout(t));
    };
  }, []);

  // choosing a doorway: the veil catches in the room's silk, the door shuts
  // behind you, and the hash flips beneath the veil
  const enter = (hash: RoomHash) => {
    window.dispatchEvent(new CustomEvent("home-dive-veil", { detail: { hash } }));
    close();
    timers.current.push(
      window.setTimeout(() => {
        window.location.hash = hash;
      }, 240),
    );
  };

  const tour = () => {
    close();
    window.dispatchEvent(new CustomEvent("companion-tour"));
  };

  // scroll lock + focus trap + focus restore while the hall is open
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add("foyer-open");
    const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", trap);
    return () => {
      document.documentElement.classList.remove("foyer-open");
      window.removeEventListener("keydown", trap);
      prev?.focus?.();
    };
  }, [open, close]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="foyer"
          role="dialog"
          aria-modal="true"
          aria-label={FOYER.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          onClick={close}
        >
          <div
            ref={panelRef}
            className="foyer-room"
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
          >
            <header className="foyer-head">
              <p className="foyer-eyebrow">{FOYER.eyebrow}</p>
              <h2 className="foyer-title">{FOYER.title}</h2>
              <p className="foyer-sub">{FOYER.sub}</p>
            </header>
            <div className="foyer-greet">
              <span className="foyer-greet-dot" aria-hidden />
              <p>{FOYER.greet}</p>
              <button type="button" className="foyer-tour" onClick={tour}>
                {FOYER.tour}
              </button>
            </div>
            <nav className="foyer-doors" aria-label="Rooms">
              {DOORS.map((room) => (
                <button
                  key={room.hash}
                  type="button"
                  className="foyer-door"
                  style={{ "--door": `var(--door-${room.hash})` } as CSSProperties}
                  onClick={() => enter(room.hash as RoomHash)}
                >
                  <span className="foyer-door-index">{room.index}</span>
                  <span className="foyer-door-name">{room.label}</span>
                  <span className="foyer-door-line">{room.line.toLowerCase()}</span>
                  {lastRoom === room.hash && (
                    <span className="foyer-door-mark">{FOYER.remember}</span>
                  )}
                </button>
              ))}
            </nav>
            <footer className="foyer-foot">
              <button type="button" className="foyer-leave" onClick={close}>
                {FOYER.leave}
              </button>
            </footer>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
