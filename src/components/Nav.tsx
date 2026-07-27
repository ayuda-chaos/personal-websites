"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion } from "framer-motion";
import { ELSEWHERE, NAME, ROOM_NAV } from "@/lib/content";
import { NavThread } from "@/components/NavThread";

const DESTINATION_ROOMS = ROOM_NAV.filter((room) => room.hash !== null);

/** The silk rule under the bar warms to the active room's color — the nav
 *  carries a thread of the world you're standing in. */
function silkVar(active: string) {
  return active === "hero" ? "var(--cloud-light)" : `var(--door-${active})`;
}

export function Nav() {
  const [active, setActive] = useState("hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = () => {
      setActive(window.location.hash.slice(1) || "hero");
      setMobileOpen(false);
    };
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    document.documentElement.classList.add("nav-open");
    const menuButton = menuButtonRef.current;
    const panel = mobileRef.current;
    const focusable = panel?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();

    const trap = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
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
      document.documentElement.classList.remove("nav-open");
      window.removeEventListener("keydown", trap);
      menuButton?.focus();
    };
  }, [mobileOpen]);

  const close = () => setMobileOpen(false);
  const openCompanion = () => {
    close();
    window.dispatchEvent(new CustomEvent("companion-open"));
  };
  const current = ROOM_NAV.find((room) => room.id === active) ?? ROOM_NAV[0];

  return (
    <nav
      aria-label="Primary navigation"
      className="gate-chrome nav-root fixed inset-x-0 top-0 z-50"
      style={{ "--nav-silk": silkVar(active) } as CSSProperties}
    >
      <div className="nav-bar mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="nav-brand">
          <a href="#hero" onClick={close} className="nav-wordmark" aria-label={`${NAME}, home`}>
            {NAME}
          </a>
        </div>

        <div className="nav-current nav-mobile-current" aria-live="polite">
          <span>{current.index}</span>
          {current.label}
        </div>

        <div className="nav-primary nav-desktop-links">
          {/* v27 the Orbit Thread — the oracle dial flattened into the
              masthead: one engraved hairline, a tick per room, and the lit
              node sliding to wherever you stand. The home station at the
              origin keeps every transition a slide (the old underline
              unmounted on #hero and popped). */}
          <NavThread />
          <span className="nav-thread-home" aria-hidden>
            {active === "hero" && (
              <motion.i
                layoutId="nav-orbit-node"
                className="nav-thread-node"
                transition={{ type: "spring", stiffness: 480, damping: 42 }}
              />
            )}
          </span>
          {DESTINATION_ROOMS.map((room) => (
            <a
              key={room.id}
              href={`#${room.id}`}
              aria-current={active === room.id ? "page" : undefined}
              className={`nav-link ${active === room.id ? "nav-link-active" : ""}`}
            >
              {room.label}
              {/* v28b the ghost node — hovering condenses a dim possibility
                  under the link before you commit; clicking collapses it
                  into the real node's slide */}
              <i className="nav-thread-ghost" aria-hidden />
              {active === room.id && (
                <motion.i
                  layoutId="nav-orbit-node"
                  className="nav-thread-node"
                  aria-hidden
                  transition={{ type: "spring", stiffness: 480, damping: 42 }}
                />
              )}
            </a>
          ))}
        </div>

        <div className="nav-actions">
          <button type="button" onClick={openCompanion} className="nav-ai-action">
            <i aria-hidden /> Ask AT-01
          </button>

          <button
            ref={menuButtonRef}
            type="button"
            aria-label={mobileOpen ? "Close room index" : "Open room index"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-room-index"
            onClick={() => setMobileOpen((open) => !open)}
            className="nav-menu-button nav-mobile-trigger"
          >
            <span>{mobileOpen ? "Close" : "Index"}</span>
            <span className={`nav-menu-icon ${mobileOpen ? "nav-menu-icon-open" : ""}`} aria-hidden><i /><i /></span>
          </button>
        </div>
      </div>

      <div className="nav-silk" aria-hidden>
        <i />
      </div>

      {mobileOpen && (
        <div
          ref={mobileRef}
          id="mobile-room-index"
          role="dialog"
          aria-modal="true"
          aria-label="Room index"
          className="nav-mobile fixed inset-0 -z-10 overflow-y-auto px-5 pb-7 pt-24 sm:px-9"
          data-lenis-prevent
        >
          <div className="nav-mobile-inner mx-auto max-w-[860px]">
            <header className="nav-mobile-head">
              <p>Portfolio / Room index</p>
              <span>Choose a room or ask the house.</span>
            </header>
            <div className="nav-mobile-list">
              {ROOM_NAV.map((room) => (
                <a
                  key={room.id}
                  href={`#${room.id}`}
                  onClick={close}
                  aria-current={active === room.id ? "page" : undefined}
                  className={`nav-mobile-link ${active === room.id ? "nav-mobile-link-active" : ""}`}
                  style={{ "--door": silkVar(room.id) } as CSSProperties}
                >
                  <span>{room.index}</span>
                  <strong>{room.label}</strong>
                  <small>{room.line}</small>
                  <i aria-hidden>↗</i>
                </a>
              ))}
            </div>
            <footer className="nav-mobile-footer">
              <button type="button" onClick={openCompanion}><i aria-hidden /> Ask AT-01</button>
              <div>
                {ELSEWHERE.map((item) => (
                  <a key={item.name} href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.name.replace(" (Twitter)", "")}
                  </a>
                ))}
              </div>
            </footer>
          </div>
        </div>
      )}
    </nav>
  );
}
