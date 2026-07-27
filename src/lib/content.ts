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
    line: "The living index", glyph: "home", primary: false, inOrbit: true,
    companionLabel: "home", aliases: ["home", "start", "index"],
  },
  {
    id: "work", hash: "work", index: "01", label: "Work", shortLabel: "Work",
    line: "Selected systems", glyph: "work", primary: true, inOrbit: true,
    companionLabel: "projects", aliases: ["work", "building", "terminal", "sapien", "tools"],
  },
  {
    id: "about", hash: "about", index: "02", label: "About", shortLabel: "About",
    line: "A letter, not a bio", glyph: "about", primary: true, inOrbit: true,
    companionLabel: "about me", aliases: ["about", "who", "bio", "story", "letter"],
  },
  {
    id: "journey", hash: "journey", index: "03", label: "Journey", shortLabel: "Journey",
    line: "Places that changed the work", glyph: "journey", primary: true, inOrbit: true,
    companionLabel: "shakti memory", aliases: ["shakti", "memory", "research", "journey"],
  },
  {
    id: "mind", hash: "mind", index: "04", label: "Mind", shortLabel: "Mind",
    line: "Attention from the inside", glyph: "mind", primary: true, inOrbit: true,
    companionLabel: "the inner room", aliases: ["mind", "vipassana", "meditation", "silence"],
  },
  {
    id: "writing", hash: "writing", index: "05", label: "Writing", shortLabel: "Writing",
    line: "Long-form thinking", glyph: "writing", primary: true, inOrbit: true,
    companionLabel: "writing", aliases: ["essays", "essay", "read", "blog", "articles"],
  },
  {
    id: "thoughts", hash: "thoughts", index: "06", label: "Raw thoughts", shortLabel: "Raw",
    line: "Notes before polish", glyph: "thoughts", primary: false, inOrbit: true,
    companionLabel: "raw thoughts", aliases: ["thoughts", "notes", "raw", "field"],
  },
  {
    id: "links", hash: "links", index: "07", label: "Elsewhere", shortLabel: "Elsewhere",
    line: "Find me elsewhere", glyph: "links", primary: false, inOrbit: false,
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
  "Everywhere at once,",
  "until something looks.",
  "Come in — it settles.",
] as const;
/** The pre-v14 entrance lines, kept so the swap back is one edit. */
export const GATE_LINES_PREV = [
  "A quiet place",
  "to think",
  "out loud.",
] as const;
export const GATE_ENTER = "Come in";
export const GATE_META = "est. 2026 · dallas";

// ── Hero art — the collage (lives in About) ──────────────────────
export const HERO_ART_CAPTION = "Full Circle — a collage I made in college";
export const HERO_ART_ALT =
  "Full Circle — a hand-made collage: cosmos, rockets and comets above, a Buddha's hand, a bluebird, rivers and forest, riders and a crowd, with the words \"Full Circle\" and \"Connected\".";
// The house's memory — the return-visit line under the meta row. Composed
// client-side from localStorage; the visitor's browser is the only place it
// lives. Keys of `weather` are Open-Meteo descriptions as /api/weather emits
// them; values are the softened clauses.
export const HOUSE_MEMORY = {
  back: "back again",
  keep: "remembered only by your browser",
  // the visitor's garden by the tree — one flower per visit ({n} = true count)
  garden: "your garden keeps {n} flowers — one for each visit",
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
  est: "Est. 2026 · Dallas — Kathmandu",
  // the title block under the stacked name — first person, plain
  role: "I build instruments for markets and minds.",
  directoryHint: "drag the house · open a room",
  // pre-hydration form of the live line (weather + both cities' hours)
  liveStatic: "dallas — kathmandu",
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
  eyebrow: "tonight's thought",
  open: "read it in raw thoughts →",
  essay: "the essay on the desk",
  read: "read it here →",
};

// ── The foyer — knock, and the villa opens into its hall (2026-07-23) ─
// Owner-editable, every word. The house register: lowercase, plain.
export const FOYER = {
  eyebrow: "you're inside",
  title: "The hall",
  sub: "seven rooms, all lit — go anywhere.",
  greet: "namaste — come in. i keep this hall. pick a door, or i'll walk you.",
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
  noMatch: "not a room yet — pick one below?",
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
    day: "pick a day — friday and saturday are his open doors.",
    time: "pick a time.",
    platform: "where should it happen?",
    name: "who should he expect? type your name below.",
    email: "and the address his reply lands at — type your email below.",
    confirm: "here's what i'll send him:",
    send: "send the request",
    sending: "sending…",
    done: "requested. he reads these himself — his reply lands at {email}.",
    invalid: "that time just closed — pick another.",
    badEmail: "that address doesn't look right — try again.",
    offline: "the desk is offline right now — the doorstep below still reaches him.",
    deskLink: "open the full desk →",
    cancel: "never mind",
    close: "all set",
    hint: "pick a chip above, or say never mind.",
    nameHint: "your name",
    emailHint: "you@example.com",
    tzFoot: "shown in your time · the desk keeps dallas time",
  },
  // poke reactions — quick joy, and sometimes the house philosophizes
  pokes: {
    quick: ["hehe.", "again!", "namaste!", "wheee.", "he taught me this one.", "ok ok — focus."],
    deep: [
      "you poke the robot, the robot pokes back. attention is like that.",
      "notice how fun this is? that's you, noticing. that's the whole secret.",
      "every tool is a mirror. you just made me dance — what does that tell you?",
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
  sub: "our assistant walks with you",
  next: "next →",
  end: "end the tour",
  steps: [
    { hash: "", line: "namaste — i'll walk you through. this is the door he built." },
    { hash: "about", line: "the letter, not a bio — who he is, plainly." },
    { hash: "journey", line: "bardiya to dallas — drag the earth, it's real." },
    { hash: "mind", line: "the inner room — ten days of silence, written plainly." },
    { hash: "work", line: "what he builds — an instrument, not a casino." },
    { hash: "writing", line: "what he writes — start with the illusion of the free." },
    { hash: "thoughts", line: "his raw thoughts — unedited, floating. open one that glows." },
    // v24 DRAFT — Aayush: the doorstep now leads with the desk; yours to reword.
    { hash: "links", line: "the doorstep — the desk books a real time with him, and every link finds him. wander freely now." },
  ],
};

// ── Journey — Bardiya, Kathmandu, a silence, then AI as a mirror ─
export const JOURNEY = {
  title: "My Journey",
  coords: "27.7°N 85.3°E → 32.8°N 96.8°W",
  paragraphs: [
    "I was born in Bardiya, in western Nepal, the only son after six sisters. So I was loved a lot, maybe too much, and my mom most of all. At home I was the quiet one, kept to myself. But put me in a classroom, or anywhere outside the house, and I couldn't shut up. I loved my friends, loved my teachers, was a little naughty, always wanted to be the best at everything. That was me as a kid. And I was always drawn to math. I loved solving problems, the satisfying click when one finally came apart. I was competitive about it, always trying to crack a problem some other way than the one we'd been taught.",
    "I left home early. I went to Kathmandu for school while I was still a kid, and home slowly turned into a place I'd get back to only a few times a year, for the festivals and the long breaks. Then, after high school, I came to the US.",
    "That's where things really changed. I started meditating, and then I sat ten days of complete silence. Vipassana. No talking, no phone, nothing. Just you and your own mind, ten days straight. It rewired something. I started seeing my own thoughts clearly, and all the stuff I used to chase so hard just loosened on its own. Everything since has been calmer. Clearer. More real.",
    "And then came the part I actually love: that same attention landed on AI. Not using ChatGPT. I mean how these things work underneath: attention, memory, understanding forming out of nothing but math. I got obsessed. I taught myself to code just to build with them. I made a couple hundred free tools back when this was all barely starting, and now I'm trying to build a memory system that works more like real understanding than storage. The deeper I go, the more it feels like meditation from the outside: the same question pointed the other way. What is the thing that pays attention? Where does understanding actually come from? The moment that gets me, every single time, is when one of these models stops feeling like a tool and starts feeling like a mirror, when we catch our own mind looking back at us.",
  ],
  line: "That's what I keep chasing. Not what AI can do, but what it shows us about being conscious at all.",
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
  "What keeps pulling me deeper is how connected all of it actually is. An LLM works a lot like our own mind: attention, memory, patterns forming out of raw information. When I sat Vipassana and learned to observe my own thinking, and later started studying how transformers process language, I realized I was looking at the same thing from two sides. The machine isn't separate from us. Every tool we've ever built is a replication of something already inside the human being. AI just makes that impossible to ignore.",
  "It's also why I care about blockchain and smart contracts. Not the noise around crypto, but the idea that you can embed rules in mathematics that no person or government can override. Code that enforces itself. It matters to me for the same reason the rest of it does: I keep looking for the places where the structure is already there, and people just haven't seen it yet.",
  // v22 — MY DRAFT from the owner's own spoken words (2026-07-25 voice note:
  // superintelligence / AGI in the real world / energy taking form /
  // "flowing pattern rather than a fixed entity"). Owner edits or deletes freely.
  "What I'm reaching for now is superintelligence — AGI in the real world, which I believe is possible. Not a being or a thing: intelligence is the same play of energy, a flowing pattern rather than a fixed entity. It already lives on the internet — in energy, not in any form — and the formless is always larger than the form. We already have it. We are trying to understand it, and give it form.",
];
export const ABOUT_PULL = "I don't learn something and then find a use for it. I see something that needs to exist, and I learn whatever it takes to build it.";
// The founder readout (v22) — the plate reads the founder like a signal.
// Labels + values are MY DRAFT, derived only from his own ABOUT paragraphs —
// owner edits every word. The last channel deliberately never resolves (the
// home field's lacuna — "leaving room for not knowing"): keep its value "—".
export const ABOUT_PLATE_LABEL = "The founder";
export const ABOUT_CHANNELS: { k: string; v: string }[] = [
  { k: "Origin", v: "Nepal" },
  { k: "Practice", v: "Vipassana — observing thought" },
  { k: "Thread", v: "Mind ↔ machine" },
  { k: "Structure", v: "Code that enforces itself" },
  { k: "Pursuit", v: "AGI — in the real world" },
  { k: "Form", v: "—" },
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
  "Products and experiments across intelligent systems, financial interfaces, and human attention.";
export const WORK: WorkItem[] = [
  {
    name: "Financial Terminal",
    status: "building",
    description:
      "Most trading tools are built to farm the person using them: endless alerts, dark patterns, dashboards that watch you back. I'm building the opposite: a terminal that does its work and then gets out of the way. No tracking. No traps. An instrument, not a casino.",
    forWhom: "For traders tired of being the product.",
  },
  {
    name: "Free AI Tools Platform",
    status: "shipped",
    description:
      "A free, open-source collection of AI tools, with no tracking, no accounts, nothing to sell. I built it before the boom to make one point: intelligence shouldn't be gatekept.",
    forWhom: "For anyone who was told they needed permission.",
    url: "https://aishortcuttools.com",
  },
  {
    name: "Sapien",
    status: "building",
    description:
      "Everyone is told AI will understand them; almost no one gets to feel their own mind inside the machine. Sapien is a set of playable acts that let you touch the idea instead of read it. I built it to be left, not to trap. You leave a little more awake than you arrived.",
    forWhom: "For anyone who wants to understand the machine that understands them.",
  },
  {
    name: "Buddhi",
    status: "shipped",
    description:
      "Can a small language model learn to reason silently — holding facts together without showing its work? I replicated Anthropic's Global Workspace paper on open-weight models, then built a curriculum that trains silent multi-step composition from scratch. A 1.7B model solving two-hop arithmetic in four tokens, no chain of thought. The whole experiment is public and reproducible.",
    forWhom: "For anyone who thinks understanding needs to be visible.",
    url: "https://github.com/Disttern108/Buddhi-silent-workspace-",
  },
];

// ── The mind — ten days of Vipassana, folded until asked for ─────
export const MIND = {
  title: "Ten days of Vipassana.",
  intro: [
    "Ten days. No phone, no books, no speaking. Four in the morning until nine at night. Just breath, and whatever the body was actually feeling.",
    "What I found there is the quietest, most practical thing I know. It's written here in full. Open it when you have ten minutes to actually read.",
  ],
  readMore: "read the whole thing",
  readLess: "fold it away",
  rings: ["the world", "the body", "thoughts", "awareness"],
  ringsCaption: "The innermost thing. Everything else is layers.",
};

export type MindBlock = { type: "h" | "p" | "pull"; text: string };

/** My own account, in full. Opens on request; never advertised. */
export const VIPASSANA: MindBlock[] = [
  { type: "h", text: "Why we're restless" },
  {
    type: "p",
    text: "Everyone is chasing peace, because everyone keeps losing it. Something happens that I don't want, or something I want doesn't happen, and the mind ties a knot. Do that for thirty years and you get a life that is technically fine and quietly unbearable.",
  },
  {
    type: "p",
    text: "And misery doesn't stay private. An agitated person radiates agitation; walk into a room behind someone furious and you feel it before a word is spoken. So the question isn't decorative. How do you actually stay balanced, so you're not handing your knots to everyone around you?",
  },
  { type: "h", text: "The fixes that don't fix" },
  {
    type: "p",
    text: "The standard advice is distraction. Angry? Count to ten. Drink water. Repeat a phrase. Scroll. It works, on the surface. But diverting attention doesn't dissolve anything; it files the anger away in the basement. A layer of calm on top, a volcano underneath. Sooner or later it erupts.",
  },
  {
    type: "p",
    text: "The opposite move, letting it all out, just multiplies the damage. Suppression buries it. Expression spreads it. Both keep the habit alive.",
  },
  { type: "h", text: "The discovery" },
  {
    type: "p",
    text: "The old answer, and it is very old: don't run, don't vent, just observe. A negativity that is watched plainly, without commentary, loses its strength and passes. The catch is practical: by the time you notice anger, it already owns you. And you can't observe abstract anger anyway. You just replay the person who caused it, which feeds it.",
  },
  {
    type: "p",
    text: "Here is the part that changed me. Every emotion shows up in the body first. The breath breaks its rhythm. A sensation starts somewhere: heat, tightness, a flutter. Mind and body are one coin, two sides. You can't watch \"anger\", but you can watch breath and sensation, and watching those is watching the anger. The body becomes an honest secretary who never sleeps: something is starting, look.",
  },
  {
    type: "p",
    text: "So you sit, and you observe what is actually there, not what you wish were there. A pleasant sensation: don't chase it. An unpleasant one: don't push it away. It rises, it passes. Everything rises and passes. After enough hours the mind's deepest habit (react, react, react) starts to unwind on its own.",
  },
  { type: "h", text: "The training, honestly" },
  {
    type: "p",
    text: "The course is three steps and no magic. Live cleanly for ten days (no lying, no harming, no intoxicants) so the mind can settle at all. Then sharpen attention on the natural breath until it holds still. Then turn that stillness onto the body and observe sensation, hour after hour, with equanimity. Morality, concentration, insight. That's the whole machine.",
  },
  {
    type: "p",
    text: "It isn't a religion, and nobody asks you to believe anything. Anger isn't Hindu or Buddhist or Christian anger. It's just anger. A universal disease needs a universal remedy.",
  },
  { type: "pull", text: "You are not the reaction. You are what watches it." },
  { type: "h", text: "What survived the retreat" },
  {
    type: "p",
    text: "Not bliss. Distance. The gap between a sensation and my response got wide enough to fit a choice inside. The mind performs when it's watched and settles when it's seen through. I saw that directly, on a cushion, not in a book.",
  },
  {
    type: "p",
    text: "A balanced mind isn't detached from the world; it's finally useful to it. When you stop reacting blindly you become capable of real action: clear, deliberate, occasionally kind. Every instrument I build starts there: a tool should widen the gap where the choice lives, never shrink it.",
  },
  {
    type: "p",
    text: "The technique is Vipassana as taught by S.N. Goenka in the tradition of Sayagyi U Ba Khin. Ten days, donation-based, taught the same way everywhere in the world. Go once. May you find real peace, real harmony.",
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
  "On why every system of power sells the feeling of freedom, and the one exit that can't be captured. If you want to sit with something longer.";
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
  { text: "Attention is the only money the mind has. Where I spend it is what my life becomes." },
  { text: "Silence is not empty. It is where everything settles enough to be seen." },
  { text: "Building is my way of thinking. The hands find what the head cannot." },
  { text: "A question held long enough becomes a door." },
  { text: "The breath was always there. Noticing it is the practice." },
  { text: "Fear is the future asking for attention it has not earned." },
  { text: "Mountains taught me scale. Code taught me patience." },
  { text: "Time does not run out. It runs through. I am the one standing still." },
  { text: "Creativity is not adding more. It is removing what was never yours." },
  { text: "Money is stored energy. The question is what I let it become." },
  { text: "Every tool I build ends up teaching me about the person using it." },
  { text: "Walking is thinking with the whole body." },
  { text: "The present moment is the only place anything has ever happened." },
  { text: "What I water grows. True for gardens, true for thoughts." },
  { text: "Home is not a place I go. It is a place I carry." },
  { text: "The work is never finished. I am the one who gets finished, again and again, into someone new." },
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
  { id: "working", minutes: 60, name: "Working session", line: "One problem, worked through together." },
];
export const PLATFORMS: PlatformOption[] = [
  { id: "meet", name: "Google Meet" },
  { id: "zoom", name: "Zoom" },
  { id: "phone", name: "Phone call" },
];
export const BOOKING = {
  eyebrow: "appointment desk",
  hours: "Fri & Sat · 11:00–20:00 Dallas",
  // v24 the Closed Book — the desk opens as one act and unfolds on request.
  foldedLead: "Weekends are for conversations. The rest is one button.",
  foldedCta: "Book an appointment",
  nextOpenLabel: "next open:",
  weekendsOpenLabel: "weekends open",
  lead: "Weekends are for conversations. Pick a time — the meeting link comes to you from my own inbox.",
  kindLabel: "meeting",
  platformLabel: "where",
  calendarLabel: "pick a day",
  slotsLabel: "pick a time",
  slotsEmpty: "choose a lit day on the calendar",
  tzNote: "times are shown in your local time",
  ctNote: "the desk keeps Dallas time (CT)",
  nameLabel: "name",
  emailLabel: "email",
  noteLabel: "anything I should read first (optional)",
  back: "change the time",
  submit: "request this slot",
  sending: "sending…",
  privacy: "Only what you type here reaches me — one email, nothing stored, no trackers.",
  confirmedTitle: "Thank you — appointment requested.",
  confirmedBody: "A confirmation has been sent to {email}. I'll follow up shortly with the meeting link and any details you need.",
  ics: "hold it in your calendar (.ics)",
  again: "request another time",
  expired: "that slot just closed — pick another.",
  failed: "the request didn't go through — try once more.",
  offlineTitle: "The desk is offline",
  offlineBody: "Write to me instead — any door below reaches me.",
  offlineEmail: "", // ← Aayush: your address for a direct mailto, or leave empty to point at the links below
  socialLead: "and find me elsewhere",
};

// ── Footer ───────────────────────────────────────────────────────
export const FOOTER_PLACE = "Nepal · United States";
export const FOOTER_NOTE = "Be present";
