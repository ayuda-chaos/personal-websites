"use client";

import { useEffect, useState, type ComponentType } from "react";
import { Hero } from "@/components/sections/Hero";
import { About } from "@/components/sections/About";
import { Journey } from "@/components/sections/Journey";
import { Mind } from "@/components/sections/Mind";
import { Writing } from "@/components/sections/Writing";
import { RawThoughts } from "@/components/sections/RawThoughts";
import { Work } from "@/components/sections/Work";
import { Elsewhere } from "@/components/sections/Elsewhere";
import { Footer } from "@/components/sections/Footer";

// Hub-and-spoke (2026-07-11, owner-requested — durov.com posture): the home
// view is just the hero and the doorstep; every other room is visited from
// the top nav, one at a time. The hash is the router.
// ponytail: "machine" stays in SECTION_IDS/ROOMS harmlessly (never mounts,
// zero atmosphere weight) — the room itself merged into home 2026-07-12
const VIEWS: Record<string, ComponentType> = {
  about: About,
  journey: Journey,
  mind: Mind,
  writing: Writing,
  thoughts: RawThoughts,
  work: Work,
  links: Elsewhere,
};

function readView() {
  if (typeof window === "undefined") return "home";
  const h = window.location.hash.slice(1);
  return h in VIEWS ? h : "home";
}

export function Views() {
  // server renders home; the client corrects deep links after mount
  const [view, setView] = useState("home");
  useEffect(() => {
    const apply = () => {
      const v = readView();
      setView(v);
      // the house's memory — which room the visitor entered; the index row
      // whispers it back on their NEXT visit (Hero reads it at load)
      if (v !== "home") {
        try {
          localStorage.setItem("house-last-room", v);
        } catch {
          // storage blocked — the house simply doesn't remember
        }
      }
      // every room opens at its top
      const lenis = (
        window as unknown as {
          __lenis?: { scrollTo: (t: number, o?: { immediate?: boolean }) => void };
        }
      ).__lenis;
      if (lenis) lenis.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const Room = view === "home" ? Hero : VIEWS[view];
  return (
    // key remounts the room so its entrance plays again
    <div key={view} className="view-fade relative z-10">
      <main>
        <Room />
      </main>
      <Footer />
    </div>
  );
}
