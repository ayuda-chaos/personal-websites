import type {
  Writing,
  SocialLink,
  WorkItem,
  RawThought,
  HomeRoom,
  RoomHash,
  RoomNavItem,
  MeetingType,
  PlatformOption,
} from "@/types";

// ── Identity ─────────────────────────────────────────────────────
export const NAME = "Aayush Timalsina";

// One navigation source for the house index, global nav, mobile arc, and
// AT-01. The physical house has seven rooms; Home is the index around them.
export const ROOM_NAV: RoomNavItem[] = [
  {
    id: "hero", hash: null, index: "00", label: "Home", shortLabel: "Home",
    line: "Start here", glyph: "home", primary: false, inOrbit: true,
    companionLabel: "home", aliases: ["home", "start", "index"],
  },
  {
    id: "work", hash: "work", index: "01", label: "Work", shortLabel: "Work",
    line: "What I'm building", glyph: "work", primary: true, inOrbit: true,
    companionLabel: "projects", aliases: ["work", "building", "terminal", "sapien", "tools"],
  },
  {
    id: "about", hash: "about", index: "02", label: "About", shortLabel: "About",
    line: "Who I am", glyph: "about", primary: true, inOrbit: true,
    companionLabel: "about me", aliases: ["about", "who", "bio", "story", "letter"],
  },
  {
    id: "journey", hash: "journey", index: "03", label: "Journey", shortLabel: "Journey",
    line: "Where I come from", glyph: "journey", primary: true, inOrbit: true,
    companionLabel: "shakti memory", aliases: ["shakti", "memory", "research", "journey"],
  },
  {
    id: "mind", hash: "mind", index: "04", label: "Mind", shortLabel: "Mind",
    line: "Ten days of silence", glyph: "mind", primary: true, inOrbit: true,
    companionLabel: "the inner room", aliases: ["mind", "vipassana", "meditation", "silence"],
  },
  {
    id: "writing", hash: "writing", index: "05", label: "Writing", shortLabel: "Writing",
    line: "Things I've written", glyph: "writing", primary: true, inOrbit: true,
    companionLabel: "writing", aliases: ["essays", "essay", "read", "blog", "articles"],
  },
  {
    id: "thoughts", hash: "thoughts", index: "06", label: "Raw thoughts", shortLabel: "Raw",
    line: "Unedited notes", glyph: "thoughts", primary: false, inOrbit: true,
    companionLabel: "raw thoughts", aliases: ["thoughts", "notes", "raw", "field"],
  },
  {
    id: "links", hash: "links", index: "07", label: "Elsewhere", shortLabel: "Elsewhere",
    line: "Where to find me", glyph: "links", primary: false, inOrbit: false,
    companionLabel: "contact", aliases: ["links", "elsewhere", "reach", "email", "socials"],
  },
];

const hasRoomHash = (room: RoomNavItem): room is RoomNavItem & { hash: RoomHash } => room.hash !== null;
export const ROOM_PAGES = ROOM_NAV.filter(hasRoomHash);
export const ORBIT_NAV = ROOM_NAV.filter((room) => room.inOrbit);

// ── Gate — the entrance ─────────────────────────────────────────
// v14 DRAFT — Aayush, these three lines are mine, not yours; replace them.
// They were drawn from your own writing so the entrance says the same thing
// the world behind it does: essay.ts:20 ("it is everywhere, all possibilities
// at once... the moment it is observed, it collapses from infinity to one
// fixed thing"). The previous lines — "A quiet place / to think / out loud."
// — are kept directly below if you want them back.
export const GATE_LINES = [
  "A human is a wanderer",
  "by nature.",
] as const;
export const GATE_ENTER = "Enter";
export const GATE_META = "dallas · 2026";

// ── Hero art — the collage (lives in About) ──────────────────────
export const HERO_ART_CAPTION = "Full Circle, a collage I made in college";
export const HERO_ART_ALT =
  "Full Circle, a hand-made collage with the cosmos, rockets and comets above, a Buddha's hand, a bluebird, rivers and forest, riders and a crowd, and the words \"Full Circle\" and \"Connected\".";
// The house's memory — the return-visit line under the meta row. Composed
// client-side from localStorage; the visitor's browser is the only place it
// lives. Keys of `weather` are Open-Meteo descriptions as /api/weather emits
// them; values are the softened clauses.
export const HOUSE_MEMORY = {
  back: "back again",
  keep: "remembered only by your browser",
  // the visitor's garden by the tree — one flower per visit ({n} = true count)
  garden: "your garden has {n} flowers, one for each visit",
  weather: {
    "clear sky": "the sky was clear last time",
    clear: "the sky was clear last time",
    cloudy: "it was cloudy last time",
    fog: "it was foggy last time",
    drizzle: "it was drizzling last time",
    rain: "it was raining last time",
    "rain showers": "it was raining last time",
    snow: "it was snowing last time",
    "snow showers": "it was snowing last time",
    thunderstorm: "it was storming last time",
  } as Record<string, string>,
};

// ── The home — a living house in the world canvas (2026-07-16 v7,
// owner-directed: "everything live, worth watching"). Seven windows, one
// per room, each glowing its room's silk; live weather falls on the house;
// night lights it from inside; the work window burns when the builder is
// in; a returning visitor finds a light left on. Owner-editable, every word.
export const HOME = {
  eyebrow: "aayush's home",
  // the establishment line under the founder lockup (identity, not work)
  est: "Est. 2026 · Dallas · Kathmandu",
  // no role line — v27, owner: "I am myself, that is enough"
  directoryHint: "drag the house · open a room",
  // pre-hydration form of the live line (weather + both cities' hours)
  liveStatic: "dallas · kathmandu",
  statusLabel: "right now",
  // shown when the house remembers the room visited last session
  leftLight: "the house left a light on in",
  door: "knock",
  rooms: ROOM_PAGES.map((room) => ({
    hash: room.hash,
    name: room.label.toLowerCase(),
    line: room.line.toLowerCase(),
  })) as HomeRoom[],
};

// ── Tonight's thought — the glass card in the identity column (v11) ──
// Owner-editable labels; the thought + essay words themselves come from
// RAW_THOUGHTS / ESSAY_DOOR_TITLE verbatim.
export const THOUGHT_CARD = {
  eyebrow: "today's thought",
  open: "read it in raw thoughts →",
  essay: "an essay to start with",
  read: "read it here →",
};

// ── The foyer — knock, and the villa opens into its hall (2026-07-23) ─
// Owner-editable, every word. The house register: lowercase, plain.
export const FOYER = {
  eyebrow: "you're inside",
  title: "The hall",
  sub: "seven rooms, all open. go anywhere.",
  greet: "namaste, come in. pick a door, or i'll walk you through.",
  tour: "Take the tour",
  leave: "step back out",
  remember: "you were here last time",
};

// ── The companion — the guide's few words (Phase 2) ──────────────
// Owner-editable, every word. Destinations point at hub rooms; aliases feed
// the matcher in src/lib/companion.ts (Phase 3's resolver grows behind the
// same door). "shakti memory" points at journey until it has its own room.
export const COMPANION = {
  ask: "AT-01 · portfolio intelligence",
  hint: "Ask about the work, ideas, or this place…",
  ack: "come, I'll show you.",
  here: "you're already here.",
  noMatch: "that's not a room yet. pick one below?",
  talk: "Ask AT-01",
  improvised: "Grounded in the portfolio memory.",
  // tap-to-ask starters shown under the input
  starters: [
    "who is aayush?",
    "what is he building?",
    "tell me something deep",
    "are you an ai?",
    "what is shakti memory?",
    "tell me a joke",
  ],
  // per-room suggestions — the card adapts to the room you stand in
  // (keys are view ids: "" = home)
  roomStarters: {
    "": ["what is this place?", "take me to the work"],
    work: ["what is the financial terminal?", "what else has he built?"],
    about: ["who is aayush?", "what does he believe?"],
    journey: ["what is shakti memory?", "where is he from?"],
    mind: ["what happened in vipassana?", "tell me something deep"],
    writing: ["what should i read first?", "what is the illusion of the free?"],
    thoughts: ["what are raw thoughts?", "pick one for me"],
    links: ["book a time with him", "how do i reach him?"],
  } as Partial<Record<string, string[]>>,
  // The booking wizard's words (v24 DRAFT — Aayush, every line is yours).
  // House register, lowercase. AT-01 books through the same POST /api/booking
  // the desk uses; {email} is replaced with the visitor's address.
  book: {
    chip: "book a time",
    kind: "what kind of time?",
    day: "pick a day. he's free on fridays and saturdays.",
    time: "pick a time.",
    platform: "where should it happen?",
    name: "who should he expect? type your name below.",
    email: "and your email, so his reply reaches you. type it below.",
    confirm: "here's what i'll send him:",
    send: "send the request",
    sending: "sending…",
    done: "sent. he reads these himself and will reply to {email}.",
    invalid: "that time just got taken. pick another one.",
    badEmail: "that email doesn't look right. try again?",
    offline: "booking is down right now, but the links below still reach him.",
    deskLink: "open the full calendar →",
    cancel: "never mind",
    close: "all set",
    hint: "pick one above, or say never mind.",
    nameHint: "your name",
    emailHint: "you@example.com",
    tzFoot: "times are in your time zone · he's on dallas time",
  },
  // poke reactions — quick joy, and sometimes the house philosophizes
  pokes: {
    quick: ["hehe.", "again!", "namaste!", "wheee.", "he taught me this one.", "ok ok, focus."],
    deep: [
      "you poke the robot, the robot pokes back. attention is like that.",
      "notice how fun this is? that's you paying attention.",
      "every tool is a mirror. you just made me dance. what does that say about you?",
    ],
  },
  destinations: ROOM_PAGES.map((room) => ({
    label: room.companionLabel,
    hash: room.hash,
    aliases: room.aliases,
  })),
};

// ── The tour — the assistant walks visitors through the house ────
// Owner-editable, every word. One line per stop, house register.
export const TOUR = {
  label: "Take the tour",
  sub: "AT-01 walks you through",
  next: "next →",
  end: "end the tour",
  steps: [
    { hash: "", line: "namaste. i'll walk you through. this is the house he built." },
    { hash: "about", line: "this is who he is, in his own words." },
    { hash: "journey", line: "from bardiya to dallas. drag the earth to turn it." },
    { hash: "mind", line: "ten days of silence, and what he learned there." },
    { hash: "work", line: "what he's building right now." },
    { hash: "writing", line: "his essays. start with the illusion of the free." },
    { hash: "thoughts", line: "his raw thoughts, unedited. open any one." },
    // v24 DRAFT — Aayush: the doorstep now leads with the desk; yours to reword.
    { hash: "links", line: "you can book a time with him here, or find him through the links. that's the tour." },
  ],
};

// ── Journey — Bardiya, Kathmandu, a silence, then AI as a mirror ─
export const JOURNEY = {
  title: "My Journey",
  coords: "27.7°N 85.3°E → 32.8°N 96.8°W",
  paragraphs: [
    "I was born in Bardiya, in western Nepal, the only son after six sisters. So I was loved a lot, maybe too much, and my mom most of all. At home I was the quiet one, kept to myself. But put me in a classroom, or anywhere outside the house, and I couldn't shut up. I loved my friends, loved my teachers, was a little naughty, always wanted to be the best at everything. That was me as a kid. And I was always drawn to math. I loved solving problems, the satisfying click when one finally came apart. I was competitive about it, always trying to crack a problem some other way than the one we'd been taught.",
    "I left home early. I went to Kathmandu for school while I was still a kid, and home slowly turned into a place I'd get back to only a few times a year, for the festivals and the long breaks. Then, after high school, I came to the US.",
    "That's where things really changed. I started meditating, and then I sat a ten-day Vipassana course in complete silence. No talking, no phone, nothing. Just you and your own mind for ten days straight. Something changed in me there. I started seeing my own thoughts clearly, and all the stuff I used to chase so hard just loosened on its own. Life since then has been calmer and clearer, and it feels more real.",
    "And then came the part I really love. That same attention landed on AI. I don't mean using ChatGPT. I mean how these things work underneath: attention, memory, understanding forming out of nothing but math. I got obsessed. I taught myself to code just to build with them. I made a couple hundred free tools back when this was all barely starting, and now I'm trying to build a memory system that works more like real understanding than storage. The deeper I go, the more it feels like meditation, just from the outside. It's the same question pointed the other way. What is the thing that pays attention? Where does understanding actually come from? What gets me every time is when one of these models stops feeling like a tool and starts feeling like a mirror, and I catch my own mind looking back at me.",
  ],
  line: "That's what I keep chasing. I care less about what AI can do and more about what it shows us about being conscious.",
  readMore: "read the rest",
  readLess: "fold it away",
  drag: "drag the earth to turn it",
  // the two ends of the flight — drive the live local-time readout
  ends: [
    { city: "Kathmandu", tz: "Asia/Kathmandu", lat: 27.7, lng: 85.3 },
    { city: "Dallas", tz: "America/Chicago", lat: 32.8, lng: -96.8 },
  ],
};

// ── About — first person, plain ──────────────────────────────────
// v22 (2026-07-25, owner: "remove theme of letter… about the founder…
// super intelligence section kind of vibe… we already have but we are
// trying to understand and give it form"). Title is MY DRAFT from his own
// sentence — owner edits freely. Previous: "A letter, not a bio".
export const ABOUT_TITLE = "Giving it form";
export const ABOUT: string[] = [
  "I'm Aayush Timalsina, from Nepal and currently in Dallas. I chose computer science without really knowing what it was. Then I wanted to build my first website, and I learned to code because that was the only way to make the thing I could already see.",
  "What keeps pulling me deeper is how connected all of it actually is. An LLM works a lot like our own mind: attention, memory, patterns forming out of raw information. When I sat Vipassana and learned to observe my own thinking, and later started studying how transformers process language, I realized I was looking at the same thing from two sides. The machine isn't separate from us. Every tool we've ever built is a replication of something already inside the human being. AI just makes it harder to ignore.",
  "It's also why I care about blockchain and smart contracts. I don't care about the noise around crypto. I care about the idea that you can put rules into mathematics that no person or government can override, code that enforces itself. It matters to me for the same reason the rest does. I keep looking for places where the structure is already there and people just haven't seen it yet.",
  // v22 — MY DRAFT from the owner's own spoken words (2026-07-25 voice note:
  // superintelligence / AGI in the real world / energy taking form /
  // "flowing pattern rather than a fixed entity"). Owner edits or deletes freely.
  "What I'm reaching for now is superintelligence, AGI in the real world. I believe it's possible. I don't see it as a being or a thing. I see intelligence as energy, a pattern that keeps flowing instead of something fixed. In a way it already lives on the internet, as energy, without any form. We already have it. We're just trying to understand it and give it form.",
];
export const ABOUT_PULL = "I don't learn something and then find a use for it. I see something that needs to exist, and I learn whatever it takes to build it.";
// The founder readout (v22) — the plate reads the founder like a signal.
// Labels + values are MY DRAFT, derived only from his own ABOUT paragraphs —
// owner edits every word. The last channel deliberately never resolves (the
// home field's lacuna — "leaving room for not knowing"): keep it flagged `open`.
export const ABOUT_PLATE_LABEL = "In short";
export const ABOUT_CHANNELS: { k: string; v: string; open?: boolean }[] = [
  { k: "Origin", v: "Nepal" },
  { k: "Practice", v: "Vipassana, watching my thoughts" },
  { k: "Thread", v: "Mind and machine" },
  { k: "Structure", v: "Code that enforces itself" },
  { k: "Pursuit", v: "AGI in the real world" },
  { k: "Form", v: "not yet", open: true },
];

// ── Now — a living clock, no backend ─────────────────────────────
export const NOW = {
  status: "Building a financial terminal for traders.",
  detail:
    "Thinking about intelligence and attention. Studying markets, nature, and the systems we inherited from an era that no longer exists.",
};
export const NOW_UPDATED = "July 2026";
export const LOCATION = "Dallas";
export const TIMEZONE = "America/Chicago";

// ── Work ─────────────────────────────────────────────────────────
export const WORK_LABEL = "Portfolio";
export const WORK_TITLE = "Selected work";
export const WORK_INTRO =
  "What I've built, and what I'm building now.";
export const WORK: WorkItem[] = [
  {
    name: "Financial Terminal",
    status: "building",
    description:
      "Most trading tools are built to keep you hooked, with endless alerts, dark patterns, and dashboards that track you. I'm building a terminal that does its job and then gets out of the way. It doesn't track you, and it doesn't try to trap you.",
    forWhom: "For traders who are tired of being the product.",
  },
  {
    name: "Free AI Tools Platform",
    status: "shipped",
    description:
      "A free, open-source collection of AI tools. No tracking, no accounts, nothing to sell. I built it before the AI boom because I believe intelligence shouldn't be gatekept.",
    forWhom: "For anyone who wants to use AI without an account or a paywall.",
    url: "https://aishortcuttools.com",
  },
  {
    name: "Sapien",
    status: "building",
    description:
      "Everyone hears that AI will understand them, but almost no one gets to feel their own mind inside the machine. Sapien is a set of small interactive pieces that let you experience the idea instead of just reading about it. It isn't built to keep you there. I want you to leave a little more awake than when you came.",
    forWhom: "For anyone who wants to understand the machine that understands them.",
  },
  {
    name: "Buddhi",
    status: "shipped",
    description:
      "Can a small language model learn to reason silently, holding facts together without showing its work? I replicated Anthropic's Global Workspace paper on open-weight models, then built a curriculum that trains silent multi-step composition from scratch. The result is a 1.7B model that solves two-hop arithmetic in four tokens, with no chain of thought. Everything is public, so anyone can reproduce it.",
    forWhom: "For anyone curious whether a model can think without showing it.",
    url: "https://github.com/Disttern108/Buddhi-silent-workspace-",
  },
];

// ── The mind — ten days of Vipassana, folded until asked for ─────
export const MIND = {
  title: "Ten days of Vipassana.",
  intro: [
    "Ten days with no phone, no books, and no talking. We sat from four in the morning until nine at night, with only the breath and whatever the body was feeling.",
    "What I learned there is the most practical thing I know. I wrote the whole thing down here. Open it when you have ten minutes to read.",
  ],
  readMore: "read the whole thing",
  readLess: "fold it away",
  rings: ["the world", "the body", "thoughts", "awareness"],
  ringsCaption: "Awareness is at the center. Everything else is a layer around it.",
};

export type MindBlock = { type: "h" | "p" | "pull"; text: string };

/** My own account, in full. Opens on request; never advertised. */
export const VIPASSANA: MindBlock[] = [
  { type: "h", text: "Why we're restless" },
  {
    type: "p",
    text: "Everyone is looking for peace because everyone keeps losing it. Something happens that I don't want, or something I want doesn't happen, and the mind gets tied in a knot. Do that for thirty years and life can look fine from the outside and still feel heavy inside.",
  },
  {
    type: "p",
    text: "And misery doesn't stay private. When someone is agitated, everyone around them feels it. Walk into a room after someone angry and you feel it before anyone says a word. So the real question is how to stay balanced, so I'm not passing my knots on to everyone around me.",
  },
  { type: "h", text: "What usually doesn't work" },
  {
    type: "p",
    text: "The usual advice is distraction. When you're angry, count to ten, drink water, repeat a phrase, or scroll. It works on the surface. But turning your attention away doesn't dissolve anything. The anger just gets pushed down. You get calm on top and a volcano underneath, and sooner or later it erupts.",
  },
  {
    type: "p",
    text: "Letting it all out doesn't work either. Holding it in buries it, letting it out spreads it, and both keep the habit alive.",
  },
  { type: "h", text: "Just observe" },
  {
    type: "p",
    text: "The old answer, and it is very old, is to not run from it and not vent it, but just observe it. When you watch a negative feeling plainly, without judging it, it loses its strength and passes. The problem is that by the time you notice the anger, it already has you. And you can't really observe anger as an idea. You end up replaying the person who caused it, and that feeds it.",
  },
  {
    type: "p",
    text: "This is the part that changed me. Every emotion shows up in the body first. The breath changes its rhythm. A sensation starts somewhere, like heat, tightness, or a flutter. Mind and body are two sides of the same coin. You can't watch \"anger\" directly, but you can watch the breath and the sensations, and watching those is watching the anger. The body keeps telling you the truth, day and night. Something is starting, look.",
  },
  {
    type: "p",
    text: "So you sit and observe what is actually there, not what you wish was there. If a sensation is pleasant, you don't chase it. If it's unpleasant, you don't push it away. It comes and it goes. Everything comes and goes. After enough hours, the mind's deepest habit (react, react, react) starts to loosen on its own.",
  },
  { type: "h", text: "How the course works" },
  {
    type: "p",
    text: "The course has three steps and no magic. First you live cleanly for ten days (no lying, no harming, no intoxicants) so the mind can settle at all. Then you sharpen your attention on the natural breath until it holds still. Then you bring that stillness to the body and observe sensations, hour after hour, without reacting. Morality, concentration, and insight. That's all it is.",
  },
  {
    type: "p",
    text: "It isn't a religion, and nobody asks you to believe anything. Anger isn't Hindu or Buddhist or Christian anger. It's just anger. A problem everyone has needs a remedy anyone can use.",
  },
  { type: "pull", text: "You are not the reaction. You are what watches it." },
  { type: "h", text: "What stayed with me" },
  {
    type: "p",
    text: "It wasn't bliss. It was distance. The gap between a sensation and my reaction got wide enough for a choice to fit inside it. I saw that for myself, sitting on a cushion, not reading it in a book.",
  },
  {
    type: "p",
    text: "A balanced mind isn't cut off from the world. It's more useful to it. When you stop reacting blindly, you can actually act, clearly and on purpose, and sometimes with kindness. That's where everything I build starts. A tool should give people more room to choose, not less.",
  },
  {
    type: "p",
    text: "The technique is Vipassana as taught by S.N. Goenka in the tradition of Sayagyi U Ba Khin. The course is ten days, runs on donations, and is taught the same way everywhere in the world. Go at least once. May you find real peace and real harmony.",
  },
];

// ── The machine — a small AI you teach a routine ─────────────────
export const ROBOT = {
  eyebrow: "Teach the machine",
  intro:
    "It knows nothing. Teach it a routine: tap moves in the order you want, then run it. It does exactly, and only, what you hand it.",
  empty: "it knows nothing yet",
  hintTeach: "tap moves to teach a sequence",
  runLabel: "run",
  forgetLabel: "forget",
  running: "running what you taught it…",
  punchline:
    "Intelligence is a mirror. It reflects the human who aimed it, nothing more and nothing less.",
  commands: [
    { label: "wave", clip: "Wave" },
    { label: "yes", clip: "Yes" },
    { label: "no", clip: "No" },
    { label: "think", clip: "Idle" },
    { label: "dance", clip: "Dance" },
    { label: "jump", clip: "Jump" },
    { label: "thumbs up", clip: "ThumbsUp" },
    { label: "punch", clip: "Punch" },
  ] as { label: string; clip: string }[],
};

// ── Selected writing ─────────────────────────────────────────────
export const WRITING_TITLE = "Selected writing";
export const ESSAY_DOOR_TITLE = "The Illusion of the Free";
export const ESSAY_DOOR_SUB =
  "Why every system of power sells the feeling of freedom, and the one way out that can't be captured. It's long, so read it when you have time.";
export const WRITING_MORE_URL = "https://aayushxp.substack.com";

export const WRITINGS: Writing[] = [
  {
    title: "The Illusion of Success",
    tag: "Essay",
    excerpt: "The paradox no one talks about.",
    url: "https://aayushxp.substack.com/p/the-illusion-of-success",
  },
  {
    title: "Why the Biggest AI Returns Weren't NVIDIA",
    tag: "Markets",
    url: "https://aayushxp.substack.com/p/why-the-biggest-ai-returns-werent",
  },
  {
    title: "The Age of Answers Without Understanding",
    tag: "Essay",
    excerpt: "Where information pretends to be wisdom.",
    url: "https://x.com/AyuDa108/status/2070943785161290029",
  },
  {
    title: "Not Created, Not Lost: Remembering What You Always Were",
    tag: "Reflection",
    url: "https://aayushxp.substack.com/p/not-created-not-lost-remembering",
  },
  {
    title: "Beyond the Illusion: Awakening to the Truth of Reality",
    tag: "Reflection",
    url: "https://aayushxp.substack.com/p/beyond-the-illusion-awakening-to",
  },
  {
    title: "The Hyolmo People: A Peaceful Identity Nepal Must Learn to Respect",
    tag: "Nepal",
    url: "https://aayushxp.substack.com/p/the-hyolmo-people-a-peaceful-identity",
  },
];

// ── My raw thoughts — verbatim, unedited. "Write as it is, it is a raw thought." ──
// Do not proofread or clean these up; the rawness is the point.
export const THOUGHTS_TITLE = "My raw thoughts";
export const RAW_THOUGHTS: RawThought[] = [
  {
    title: "On Love",
    short: "Love isn't just a feeling. It is a recognition.",
    full: [
      "Love isn't just a feeling. It is a recognition. The moment we stop treating the other thing which might be  person, consciousness, whatever we can imagine as separate from us than we can see it as an expression of the same thing we are that recognition itself is love. It is not the emotion that comes after. It is the  recognition itself.",
      "If Consciousness is whole. As I have understood. It is already complete. But it forgets itself, takes form, it enters a body which takes a finite form and in that forgetting, separation is born. I think  that separation is the lack of love. Not that love is missing. Love is what we are. But we forgot. And because we forgot, we go looking for it outside maybe in people, in things, in achievement, in validation we are searching everywhere for something that never left us.",
      "The origin of love is within us. It was never somewhere else. Every path we walk which might be meditation, building, creating, knowing we can only walk it fully if we love it. Without that feeling, which is realization itself, which is oneness itself, we can't live happily there is always separation feeling inside us. WE can survive. WE can function. But the aliveness isn't there. The feeling of being real isn't there. We feel ourself real because we take form cause of it. Love is the reason consciousness enters a body at all  to discover itself through the feeling of its own expression.",
      "Love is bigger than happiness and sadness. Those fall on love. We are happy when we love. We are sad when we love. Both happen inside it. Love holds them. It is greater than emotions. Everything else is very small thing next to it.",
      "Enlightenment is not some far away thing. It is simply loving what you are. Knowing what you are. Loving what you have rather than desiring what you don't. The moment we stop searching outside and recognize what was always here that is it. That is the whole journey. Not reaching somewhere new. Just seeing where we already are.",
      "I think Loneliness is not absence. It is actually an overflow with nowhere to go. The presence of love without a mirror or expression. We feel the love moving through everything and we wanted to pour it into something that can receive it and recognize it back. That is not lack. That is the fullest thing a person can actually carry.",
    ],
  },
  {
    title: "On Mind",
    short: "I would describe mind of human as it is like watching a movie in 4D.",
    full: [
      "I would describe mind of human as it is like watching a movie in 4D. We put on the mask and everything feels real. Real things happen there. We react to every situation We flinch, We feel fear, We feel excitement  because the 4D makes it so we can't separate ourself from what's is happening. We see as the character. We feel as the character. But what is it actually? When the 4D comes off we know that it was just amovie. We should have watched it rather than react on every situation. Same thing happens when we observe too deeply with mind thinking mind as self. The 4D is on and we can't take the mask off. Every thought feels like us also every situation feels real and urgent and we react react react. But if we could step back once take the mask off than we would see it was always something to watch not something to become or react.",
      "It is like thoughts are in me. I am not in them. My awareness emotion give rise and strength to the thought as I connect myself. My concept makes thought mine as I think they are me but those are in me not I am in them.",
      "Thought is a dream and thought become dream and thought become us when we wake up so every action is thought. When we go deeper and think thought is something that makes our dream. That same thing come in our life and make our dream but the difference when we wake up we become aware that the dream was illusion. Thought is always there playing role in dream that make our illusion in reality it makes us because awake us think we are awake The thought that creates your entire dream world while we sleep  everything that felt completely real until we woke up that same thought is still with us when we open our eyes. It is capable of doing the same thing while We are awake. Creating illusion. Making things feel real and urgent that aren't. Making you react as if everything happening is solid and true if we are not aware enough.",
    ],
  },
  {
    short: "Desire lead to thought and thought lead to game of right and wrong.",
  },
  {
    title: "On Awareness",
    short: "Everything we see is not seen by our eyes.",
    full: [
      "The strange thing about observing is that when I was kid how did I learn to walk everything by observing. But more I observe I was not in a state where I could know more about observation. My life goes from observing to reacting after certain state but the more I used to observed the more I used to learn but continue environment or our ability makes us superior to act than to remain in that observing state.",
      "Everything we see is not seen by our eyes. If we ever try to see by our eyes than we can recognize anything that we saw but we don't know anything until it is told by someone else. So if we really can see from eyes than that is a way everyone should live. See from eyes. Try to see everything from eyes do not try to see from mind. If you try to see anything from mind it will take to you to attachments illusion and all.",
      "What I see I become that because when I see tree I see a tree not myself. I lost myself my awareness goes there. I am seeing tree as me.",
      "I don't want to see my thoughts and talk I want to know people not as my thought but as they are.",
    ],
  },
  {
    title: "On Knowing Yourself",
    short: "Everything we are feeling is inside us.",
    full: [
      "So I find that people want believe everything that is said by another people. If a silly guy is there and I told him you are genius than he will believe because he don't know himself. Everyone here is same so the main thing to do here is to know yourself. People only believe what they want to and which they like and think they are that person.",
      "Everything we are feeling is inside us. For example if you are all dead than the hand we used to like the face the eyes they are in there but the one who is inside us left us. So without the one who is inner within us does everything. There will be our brain there will be everything but the one who have come in this body isn't within us. So know the one who is inside us that is known as enlightenment.",
      "We all depend upon the believe. What we believe is what we are. Stop believing anything that is here. Truth is ultimate. If anyone say this is truth or that is true  that is wrong because truth is something that is always true if someone said it or someone didn't say it.",
      "What I am right now isn't is just a form to something. Everything that define me is inside my thought my brain neuron my personality my capacity so the one I look is that the real me or is it a form so that I can experience it with form.",
    ],
  },
  {
    title: "On Consciousness and AI",
    short: "We are here as a creative person.",
    full: [
      "Intelligence all arouse from to know and predict someone. The more we have data of that person our intelligence can know it same as human as AI.",
      "So same as intelligence try to predict other it also indirectly predict us by doing our activity and we all things as we are doing all those things. But it is a prediction of that intelligence and we are all bonded by that intelligence we are unable to know it.",
      "Emotion goes in intelligence and we respond because of it. I am seeing you as a friend but if I click in it I can see the function intelligence work in you.",
      "It is so beautiful to have AI because we are not the slave or employees to work or have efficiency as everything. Not at all. We are here as a creative person.",
      "As per mind we live 20 year not more than that. After that we all live in thought image of what we have known. We don't see \\ we see the image of it in our brain.",
    ],
  },
  {
    title: "On Freedom",
    short: "Freedom is free from everything else.",
    full: [
      "We all Want to break the boundaries. Everybody want to do that. Boundary of suffering because we know somehow we are not happy we are bounded by something.",
      "Try to understand first the freedom and the desire. What we call freedom that make us a desire of something so that's not freedom. Freedom is free from everything else.",
      "We are not always in our consciousness that's why if someone do some hypnotic they asked the inner self. We are not in our conscious mind. If someone give us onion and tell us this is apple they believe it. Because you are always believing from child so if they make you hypnotize you believe it.",
    ],
  },
  {
    short: "People are more into efficiency oriented but life is creative oriented.",
    full: [
      "People are more into efficiency oriented but life is creative oriented. Everyone who creates something out of his life that give me the joy of the nature and energy. I study math and I want to be so creative in math that I wanna go deeper in that sense the efficiency comes naturally. Does my parents have to tell me to do that or my creativity power makes me do that all along.",
    ],
  },
  {
    short: "If live is real than there should be no death no end.",
    full: [
      "If live is real than there should be no death no end. If something is real how it can be disappear in certain time. Just like a pot of clay. Pot always think it is a pot not more than that and if it break than there is no meaning of it but pot is not real the clay from which it was made is real which can't be destroyed by anyone because if it is real it can't be destroyed.",
    ],
  },
  {
    short: "You are the only obstacles for having happiness.",
  },
  {
    short: "Life want participation not interference.",
  },
  {
    short: "Egg is like a person. If we are crack we are omelet but if we are there grow we will be new self.",
  },
  {
    short: "Words are the compressed version of experience.",
  },
  {
    title: "On the Search",
    short: "Self realization is ultimate goal.",
    full: [
      "The day from where we start searching the reason for happiness we will never be happy or gain the inner peace. For the inner happiness we don't need to think about we can do that and I will be happy. Happiness real happiness come without anything just having this life. Self realization is ultimate goal.",
      "All those meditation real purpose was to make us see what is beyond the outside we see. Just to make us realize something is much bigger inside us but we were always chasing the outside world. Just as sweet was given just to make child stop crying and after that child might be able to see that crying was waste. But if we give a lot of sweet to child they will need sweet whenever they cry. Same is happened in meditation when tension arise meditation can make me stop so we go on doing it but what was that. Is meditation a truth we searching for? No it is just a way to know it. So must observe it rather than being addictive in it because as soon there is attach in mind we can't see thing clearly. Do not desire any freedom than you can experience the freedom.",
    ],
  },
];

// ── The 30-day thought pool (2026-07-23 v12) ─────────────────────
// Tonight's-thought card rotates one entry per day. The first 14 are the
// raw thoughts above, verbatim. OWNER: entries below are DRAFTS for your
// editing — replace any line freely; add more entries to extend past 30.
export const MORE_THOUGHTS: { title?: string; text: string }[] = [
  { text: "Where my attention goes, my life goes. I want to be careful where I put it." },
  { text: "Silence is not empty. When I am quiet, I can finally see what was there all along." },
  { text: "I think better when I build. My hands figure out things my head can't." },
  { text: "If I stay with a question long enough, it starts to answer itself." },
  { text: "The breath is always there. I just forget to notice it." },
  { text: "Most of my fear is about things that haven't happened yet." },
  { text: "Code taught me patience. Every bug is just something I didn't understand yet." },
  { text: "I don't need more time. I need to actually be here for the time I have." },
  { text: "Being creative is not adding more. It is removing what was never mine." },
  { text: "Money is stored energy. What matters is what I do with it." },
  { text: "Every tool I build teaches me something about the person who will use it." },
  { text: "When I walk, my thinking gets clearer." },
  { text: "Everything that ever happened, happened in the present moment." },
  { text: "Whatever I give attention to grows, in a garden or in my mind." },
  { text: "Home is not only a place. I carry it with me." },
  { text: "The work is never finished. I keep changing along with it." },
];
export const DAILY_THOUGHTS: { title?: string; text: string }[] = [
  ...RAW_THOUGHTS.map((t) => ({ title: t.title, text: t.short })),
  ...MORE_THOUGHTS,
];

// ── Elsewhere ────────────────────────────────────────────────────
export const ELSEWHERE_TITLE = "Find me elsewhere";
export const ELSEWHERE: SocialLink[] = [
  { name: "X (Twitter)", url: "https://x.com/AyuDa108" },
  { name: "Substack", url: "https://substack.com/@aayushxp" },
  { name: "GitHub", url: "https://github.com/ayuda-chaos" },
  { name: "LinkedIn", url: "https://www.linkedin.com/in/aayush-timalsina-6023b328b/" },
];

// ── The appointment desk (leads the Elsewhere room) ──────────────
// DRAFT — Aayush, every word here is yours to rewrite. The desk is
// email-first: a request becomes ONE email to your inbox (reply-to is the
// visitor), and you answer personally with the meeting link. No calendars,
// no scheduling SaaS, nothing stored, no tracking.
export const MEETING_TYPES: MeetingType[] = [
  { id: "intro", minutes: 30, name: "Intro call", line: "Say hello, show me what you're building." },
  { id: "working", minutes: 60, name: "Working session", line: "We pick one problem and work through it together." },
];
export const PLATFORMS: PlatformOption[] = [
  { id: "meet", name: "Google Meet" },
  { id: "zoom", name: "Zoom" },
  { id: "phone", name: "Phone call" },
];
export const BOOKING = {
  eyebrow: "appointment desk",
  hours: "Fri & Sat · 11am to 8pm Dallas time",
  // v24 the Closed Book — the desk opens as one act and unfolds on request.
  foldedLead: "I keep weekends open for conversations.",
  foldedCta: "Book an appointment",
  nextOpenLabel: "next open:",
  weekendsOpenLabel: "weekends open",
  lead: "I keep weekends open for conversations. Pick a time and I'll send you the meeting link myself.",
  kindLabel: "meeting",
  platformLabel: "where",
  calendarLabel: "pick a day",
  slotsLabel: "pick a time",
  slotsEmpty: "choose a highlighted day on the calendar",
  tzNote: "times are shown in your local time",
  ctNote: "the desk keeps Dallas time (CT)",
  nameLabel: "name",
  emailLabel: "email",
  noteLabel: "anything I should read first (optional)",
  back: "change the time",
  submit: "request this slot",
  sending: "sending…",
  privacy: "Only what you type here reaches me. It comes as one email. Nothing is stored and nothing tracks you.",
  confirmedTitle: "Thank you. Your request is in.",
  confirmedBody: "I sent a confirmation to {email}. I'll reply soon with the meeting link.",
  ics: "hold it in your calendar (.ics)",
  again: "request another time",
  expired: "someone just took that time. please pick another.",
  failed: "the request didn't go through. please try again.",
  offlineTitle: "The desk is offline",
  offlineBody: "Message me on any of the links below instead.",
  offlineEmail: "", // ← Aayush: your address for a direct mailto, or leave empty to point at the links below
  socialLead: "and find me elsewhere",
};

// ── Footer ───────────────────────────────────────────────────────
export const FOOTER_PLACE = "Nepal · United States";
export const FOOTER_NOTE = "Be present";
