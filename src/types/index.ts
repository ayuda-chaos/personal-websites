export interface Writing {
  title: string;
  tag: string;
  excerpt?: string;
  url?: string;
}

export interface SocialLink {
  name: string;
  url: string;
}

/** The appointment desk's two meeting shapes. Math truth lives in lib/booking.ts. */
export type MeetingKind = "intro" | "working";

export interface MeetingType {
  id: MeetingKind;
  /** Display copy only — the route derives real duration from KIND_MINUTES. */
  minutes: 30 | 60;
  name: string;
  line: string;
}

export interface PlatformOption {
  id: string;
  name: string;
}

export interface WorkItem {
  name: string;
  status: "building" | "shipped";
  description: string;
  /** Who it's for — a quiet line, not a metric. */
  forWhom: string;
  /** Optional public link (shown as the domain). */
  url?: string;
}

/** The seven rooms the hub router knows (hash = section id). */
export type RoomHash =
  | "about"
  | "journey"
  | "mind"
  | "writing"
  | "thoughts"
  | "work"
  | "links";

export type RoomGlyph = "home" | "work" | "about" | "journey" | "mind" | "writing" | "thoughts" | "links";

/** Shared navigation metadata used by the house index, global nav, and AT-01. */
export interface RoomNavItem {
  id: "hero" | RoomHash;
  hash: RoomHash | null;
  index: string;
  label: string;
  shortLabel: string;
  line: string;
  glyph: RoomGlyph;
  primary: boolean;
  inOrbit: boolean;
  companionLabel: string;
  aliases: string[];
}

/** One room of the house — a lit window in the home scene + a plain link. */
export interface HomeRoom {
  hash: RoomHash;
  name: string;
  line: string;
}

export interface RawThought {
  title?: string;   // "On Love", etc. — absent for loose aphorisms
  short: string;    // the drifting fragment / teaser (verbatim)
  full?: string[];  // paragraphs revealed on click (verbatim); absent = short is the whole thought
}
