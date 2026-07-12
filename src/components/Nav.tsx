"use client";

import { useEffect, useState } from "react";

const ITEMS = [
  ["about", "about"],
  ["journey", "journey"],
  ["machine", "machine"],
  ["mind", "mind"],
  ["writing", "writing"],
  ["thoughts", "thoughts"],
  ["work", "work"],
  ["links", "links"],
] as const;

export function Nav() {
  const [active, setActive] = useState<string | null>(null);

  // hub-and-spoke: the hash IS the current room (see Views.tsx)
  useEffect(() => {
    const update = () => setActive(window.location.hash.slice(1) || null);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  return (
    <nav
      aria-label="Sections"
      className="gate-chrome fixed left-0 right-0 top-0 z-50 border-b border-border/50 bg-bg/80 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-4 sm:px-10">
        <a href="#" className="text-[16px] font-semibold text-ink">
          Aayush Timalsina
        </a>

        <div className="flex items-center gap-4 overflow-x-auto sm:gap-7">
          {ITEMS.map(([label, id]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "true" : undefined}
              className={`whitespace-nowrap text-[15px] capitalize transition-colors hover:text-accent ${
                active === id ? "text-accent" : "text-ink-soft"
              }`}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}
