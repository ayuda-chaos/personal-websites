"use client";

import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { WorldProvider, useWorld } from "./WorldProvider";
import { SectionTracker } from "./SectionTracker";
import { GateChoreo } from "./GateChoreo";
import { SmoothScroll } from "@/components/SmoothScroll";

const WorldCanvas = dynamic(() => import("./WorldCanvas"), { ssr: false });

function WorldStage() {
  const { tier } = useWorld();
  if (tier === "off") return null;
  return <WorldCanvas />;
}

/**
 * Mounts the living world behind the page: provider (shared MotionValues),
 * smooth scroll, the persistent canvas, and the section progress tracker.
 * Renders nothing visual itself — if WebGL/JS never arrives, the HTML site
 * is untouched.
 */
export function WorldRoot({ children }: { children: ReactNode }) {
  return (
    <WorldProvider>
      <MotionConfig reducedMotion="user">
        <SmoothScroll />
        <WorldStage />
        <GateChoreo />
        {children}
        <SectionTracker />
      </MotionConfig>
    </WorldProvider>
  );
}
