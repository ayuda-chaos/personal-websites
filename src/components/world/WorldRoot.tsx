"use client";

import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import { Component, useEffect, type ReactNode } from "react";
import { WorldProvider, useWorld } from "./WorldProvider";
import { SectionTracker } from "./SectionTracker";
import { GateChoreo } from "./GateChoreo";
import { SmoothScroll } from "@/components/SmoothScroll";

const WorldCanvas = dynamic(() => import("./WorldCanvas"), { ssr: false });

class WorldBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function WorldStage() {
  const { tier, degrade } = useWorld();
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      if (motion.matches && !new URLSearchParams(window.location.search).has("full")) degrade();
    };
    motion.addEventListener("change", onChange);
    return () => motion.removeEventListener("change", onChange);
  }, [degrade]);
  if (tier === "off") return null;
  return <WorldBoundary onFail={degrade}><WorldCanvas /></WorldBoundary>;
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
