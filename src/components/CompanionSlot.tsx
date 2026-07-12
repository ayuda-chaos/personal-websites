"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useWorld } from "@/components/world/WorldProvider";

/**
 * Where the companion stands: on the hearth, under the collage, at the hero's
 * lower right. This slot owns all the guardrails — full tier only, after the
 * gate opens, on browser idle, desktop widths, never twice after a slow
 * retreat — so the page renders fully and beautifully when he never arrives:
 * no placeholder, no box, just the hero as it already is.
 */

const Companion = dynamic(() => import("@/components/Companion").then((m) => m.Companion), {
  ssr: false,
});

const SLOW = "companion-slow";

class Quietly extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function CompanionSlot() {
  const world = useWorld();
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (world.gatePhase !== "open") return;
    try {
      if (sessionStorage.getItem(SLOW)) return;
    } catch {}
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 900));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => setReady(true), { timeout: 4000 } as IdleRequestOptions);
    return () => cancel(id as number);
  }, [world.gatePhase]);

  const retreat = () => {
    try {
      sessionStorage.setItem(SLOW, "1");
    } catch {}
    setGone(true);
  };

  if (world.tier !== "full" || !ready || gone) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-1 right-[13%] z-[5] hidden h-[252px] w-[180px] lg:block"
    >
      {/* his standing glow — contact with the hearth */}
      <div className="absolute bottom-2 left-1/2 h-8 w-36 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,194,126,0.28),transparent_70%)] blur-md" />
      <Quietly>
        <Companion onTooSlow={retreat} />
      </Quietly>
    </div>
  );
}
