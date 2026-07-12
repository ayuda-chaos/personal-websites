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

export interface WorkItem {
  name: string;
  status: "building" | "shipped";
  description: string;
  /** Who it's for — a quiet line, not a metric. */
  forWhom: string;
  /** Optional public link (shown as the domain). */
  url?: string;
}

export interface RawThought {
  title?: string;   // "On Love", etc. — absent for loose aphorisms
  short: string;    // the drifting fragment / teaser (verbatim)
  full?: string[];  // paragraphs revealed on click (verbatim); absent = short is the whole thought
}
