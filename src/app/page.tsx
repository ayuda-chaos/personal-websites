import { WorldRoot } from "@/components/world/WorldRoot";
import { GrainOverlay } from "@/components/GrainOverlay";
import { Gate } from "@/components/Gate";
import { MusicToggle } from "@/components/MusicToggle";
import { Nav } from "@/components/Nav";
import { Views } from "@/components/Views";
import { CompanionSlot } from "@/components/CompanionSlot";
import { DiveVeil } from "@/components/DiveVeil";
import { Foyer } from "@/components/Foyer";

export default function Home() {
  return (
    <WorldRoot>
      {/* static warm veil — the background for the no-canvas tier (the live
          canvas is opaque and covers it) */}
      <div
        aria-hidden
        className="fixed inset-0 -z-10 bg-[radial-gradient(120%_90%_at_50%_18%,#1E1813_0%,#191714_45%,#121110_100%)]"
      />
      <Gate />
      <GrainOverlay />
      <MusicToggle />
      <Nav />
      {/* hub-and-spoke: home is the hero + doorstep; the nav visits rooms.
          The instrument strip lives inside the hero's composition now. */}
      <Views />
      {/* the companion lives outside the keyed router — presence that travels */}
      <CompanionSlot />
      {/* the dive veil survives the view swap — it carries you through a window */}
      <DiveVeil />
      {/* knock the door and the villa opens into its hall (outside the router) */}
      <Foyer />
    </WorldRoot>
  );
}
