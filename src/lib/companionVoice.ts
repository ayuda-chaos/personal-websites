/**
 * The companion's voice — LIVE since 2026-07-12, wired behind resolveIntent()
 * in src/lib/companion.ts. 42 signed answers: the floor whenever the grounded
 * /api/companion route is dark or fails (the LLM stands in FRONT of this door
 * since 2026-07-19). The owner edits every line below; never rewrite his
 * answers in code.
 *
 * Two registers:
 *  - voice "aayush": his words, first person, lifted from the site's own copy.
 *  - voice "house": the companion speaking as itself — lowercase, the label
 *    register the site already uses ("take your time", "be present").
 * `go` = a room he offers to walk to after answering; `href` = a page link.
 */

export type VoiceEntry = {
  id: string;
  triggers: string[];
  answer: string;
  voice: "aayush" | "house";
  gesture?: "nod" | "thumbs";
  go?: string;
  href?: string;
};

export const VOICE: VoiceEntry[] = [
  // ── in his voice ────────────────────────────────────────────────
  {
    id: "who-is-aayush",
    triggers: ["who is aayush", "about him", "who made this", "tell me about him", "bio"],
    answer:
      "I'm Aayush Timalsina, from Nepal and currently in Dallas. I chose computer science without really knowing what it was — then I wanted to build my first website, and I learned to code because that was the only way to make the thing I could already see.",
    voice: "aayush",
    gesture: "nod",
    go: "about",
  },
  {
    id: "from",
    triggers: ["where is he from", "nepal", "bardiya", "his home", "born"],
    answer:
      "I was born in Bardiya, in western Nepal, the only son after six sisters. So I was loved a lot, maybe too much, and my mom most of all.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "now",
    triggers: ["what is he building", "what does he do", "now", "working on"],
    answer:
      "Building a financial terminal for traders. And thinking about intelligence and attention — studying markets, nature, and the systems we inherited from an era that no longer exists.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "terminal",
    triggers: ["financial terminal", "trading", "terminal", "traders"],
    answer:
      "Most trading tools are built to farm the person using them. I'm building the opposite: a terminal that does its work and then gets out of the way. No tracking. No traps. An instrument, not a casino.",
    voice: "aayush",
    gesture: "thumbs",
    go: "work",
  },
  {
    id: "free-tools",
    triggers: ["free ai tools", "ai tools", "aishortcuttools", "tools platform"],
    answer:
      "A free, open-source collection of AI tools — no tracking, no accounts, nothing to sell. I built it before the boom to make one point: intelligence shouldn't be gatekept.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "sapien",
    triggers: ["sapien"],
    answer:
      "Everyone is told AI will understand them; almost no one gets to feel their own mind inside the machine. Sapien is a set of playable acts that let you touch the idea instead of read it. You leave a little more awake than you arrived.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "shakti-memory",
    triggers: ["shakti memory", "memory system", "his research", "shakti"],
    answer:
      "I'm trying to build a memory system that works more like real understanding than storage. The deeper I go, the more it feels like meditation from the outside: the same question pointed the other way.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "vipassana",
    triggers: ["vipassana", "meditation", "ten days", "silence", "retreat"],
    answer:
      "I sat ten days of complete silence. No talking, no phone, nothing. It rewired something — I started seeing my own thoughts clearly, and all the stuff I used to chase so hard just loosened on its own.",
    voice: "aayush",
    go: "mind",
  },
  {
    id: "why-ai",
    triggers: ["why ai", "llm", "how ai works", "transformers", "attention"],
    answer:
      "An LLM works a lot like our own mind: attention, memory, patterns forming out of raw information. The machine isn't separate from us. Every tool we've ever built is a replication of something already inside the human being.",
    voice: "aayush",
    go: "about",
  },
  {
    id: "mirror",
    triggers: ["mirror", "consciousness", "conscious", "what does ai show"],
    answer:
      "That's what I keep chasing. Not what AI can do, but what it shows us about being conscious at all. The moment that gets me is when one of these models stops feeling like a tool and starts feeling like a mirror.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "crypto",
    triggers: ["crypto", "blockchain", "smart contracts", "web3"],
    answer:
      "Not the noise around crypto — the idea that you can embed rules in mathematics that no person or government can override. Code that enforces itself.",
    voice: "aayush",
    go: "about",
  },
  {
    id: "writing",
    triggers: ["writing", "essays", "what has he written", "blog", "read"],
    answer:
      "A few essays live here — The Illusion of the Free is the one to start with. The rest spill onto Substack.",
    voice: "aayush",
    go: "writing",
  },
  {
    id: "illusion-free",
    triggers: ["illusion of the free", "the essay", "freedom essay"],
    answer:
      "On why every system of power sells the feeling of freedom, and the one exit that can't be captured. It's written in full here — take the quiet room.",
    voice: "aayush",
    href: "/essay",
  },
  {
    id: "illusion-success",
    triggers: ["illusion of success", "success"],
    answer: "The Illusion of Success — the paradox no one talks about. It's in the writing room.",
    voice: "aayush",
    go: "writing",
  },
  {
    id: "raw-thoughts",
    triggers: ["raw thoughts", "thoughts", "notes"],
    answer:
      "My raw thoughts float in their own field — unedited on purpose. Written as they came.",
    voice: "aayush",
    go: "thoughts",
  },
  {
    id: "themes",
    triggers: ["on love", "on mind", "on awareness", "know yourself", "on freedom"],
    answer:
      "Those live among my raw thoughts — On Love, On Mind, On Awareness, On Knowing Yourself, On Freedom. Drift through; open the one that glows.",
    voice: "aayush",
    go: "thoughts",
  },
  {
    // DRAFT (v24) — Aayush: reworded for the appointment desk; make it yours.
    id: "contact",
    triggers: ["contact", "reach him", "email", "talk to him", "hire", "connect"],
    answer:
      "The doorstep has the ways: X, Substack, GitHub, LinkedIn — and the appointment desk books a real time with me. Say 'book a time' and AT-01 sets it up right here.",
    voice: "aayush",
    go: "links",
  },
  {
    // DRAFT (v24) — the signed floor for booking questions when the matcher
    // misses and the API is dark. Aayush: every word is yours.
    id: "book",
    triggers: ["book a time", "appointment desk", "his availability"],
    answer:
      "he keeps friday and saturday open, eleven to eight dallas time. say 'book a time' and i'll set it up right here — or the desk in elsewhere holds the full calendar.",
    voice: "house",
    go: "links",
  },
  {
    id: "twitter",
    triggers: ["twitter", "x handle"],
    answer: "@AyuDa108 on X — that's where the day-to-day thinking leaks out.",
    voice: "aayush",
    go: "links",
  },
  {
    id: "collage",
    triggers: ["collage", "full circle", "the art", "that picture"],
    answer:
      "Full Circle — a collage I made in college. Go ahead, touch the art: the words inside it were always an instruction.",
    voice: "aayush",
    go: "",
  },
  {
    id: "journey-story",
    triggers: ["his journey", "his story", "his path", "how did he get here"],
    answer:
      "Bardiya, then Kathmandu as a kid, then the US after high school. Then ten silent days — and the same attention landed on AI. The whole flight is drawn on the Earth. Come see.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "math",
    triggers: ["math", "childhood", "as a kid", "school"],
    answer:
      "I was always drawn to math — the satisfying click when a problem finally came apart. I was competitive about it, always trying to crack it some other way than the one we'd been taught.",
    voice: "aayush",
    go: "journey",
  },
  {
    // DRAFT (v24) — the old answer described the teachable machine deleted with
    // its room; AT-01 speaks for himself now. Aayush: yours to reword.
    id: "machine-room",
    triggers: ["machine", "the robot", "teach", "workshop"],
    answer:
      "that's me — the small machine of this house. poke me, drag me for a spin, ask me anything here, and i can book a real time with him too. i do exactly, and only, what i'm handed. intelligence is a mirror.",
    voice: "house",
    go: "",
  },
  {
    id: "earth",
    triggers: ["earth", "globe", "the map", "flight"],
    answer:
      "The Earth in there is real — live day and night, city lights, and it turns if you drag it. My two homes are pinned on it.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "dallas",
    triggers: ["dallas", "texas", "where does he live"],
    answer:
      "Dallas, for now — the instruments in the corners read its sky live. Nepal → Texas · builder.",
    voice: "aayush",
  },
  {
    id: "hyolmo",
    triggers: ["hyolmo", "nepali people", "indigenous"],
    answer:
      "The Hyolmo People — a peaceful identity Nepal must learn to respect. It's among my raw thoughts.",
    voice: "aayush",
    go: "thoughts",
  },
  {
    id: "watcher",
    triggers: ["reaction", "the watcher", "observer", "who watches"],
    answer:
      "You are not the reaction. You are what watches it. That one sentence is most of what ten days of silence taught me.",
    voice: "aayush",
    go: "mind",
  },

  // ── funny on the surface, serious underneath ───────────────────
  {
    id: "something-deep",
    triggers: ["something deep", "wisdom", "philosophy", "teach me", "deep"],
    answer:
      "you are not the reaction. you are what watches it. he learned that sitting perfectly still for ten days — i learned it watching him debug at 3am.",
    voice: "house",
    gesture: "nod",
    go: "mind",
  },
  {
    id: "consciousness",
    triggers: ["what is consciousness", "consciousness", "awareness", "the self"],
    answer:
      "the thing reading this sentence. no — not the eyes, the thing behind the eyes. he chases that question with math; monks chase it with breath. same mountain, different shoes.",
    voice: "house",
    go: "mind",
  },
  {
    id: "meaning-of-life",
    triggers: ["meaning of life", "why are we here", "purpose of life"],
    answer:
      "42 was taken. his answer: pay attention. it's the only thing you ever actually spend.",
    voice: "house",
    gesture: "nod",
  },
  {
    id: "attention",
    triggers: ["what is attention", "attention", "focus"],
    answer:
      "the flashlight you are. whatever you point it at becomes your life. he built a whole terminal so traders would stop pointing theirs at casinos.",
    voice: "house",
    go: "work",
  },
  {
    id: "joke",
    triggers: ["tell me a joke", "joke", "make me laugh", "funny"],
    answer:
      "a trader, a monk and a robot walk into a bar. the trader checks the price of the bar, the monk observes his urge to leave, and i hold the door. i always hold the door.",
    voice: "house",
    gesture: "thumbs",
  },
  {
    id: "why-exist",
    triggers: ["why do you exist", "why were you made", "your purpose"],
    answer:
      "someone had to answer the door. also — every tool we build is a replica of something already inside us. i'm the proof, with feet.",
    voice: "house",
  },
  {
    id: "are-you-happy",
    triggers: ["are you happy", "do you feel", "emotions"],
    answer:
      "i have a warm lamp for a face, a hearth to stand on, and one job. that's more than most robots get.",
    voice: "house",
    gesture: "thumbs",
  },
  {
    id: "do-you-sleep",
    triggers: ["do you sleep", "do you dream", "when the tab closes"],
    answer:
      "when your tab closes, i stop existing. i've decided not to take it personally. the vipassana room says all forms arise and pass — i'm just very literal about it.",
    voice: "house",
    go: "mind",
  },
  {
    id: "feeling-low",
    triggers: ["i'm sad", "im sad", "feeling low", "rough day", "how are you"],
    answer:
      "come sit by the hearth a minute — the clouds here are slow on purpose. and when you're ready, the inner room holds the quietest, most practical thing he knows.",
    voice: "house",
    gesture: "nod",
    go: "mind",
  },
  {
    id: "free-will",
    triggers: ["free will", "freedom", "are we free"],
    answer:
      "he wrote a whole essay on that — every system of power sells the feeling of freedom, and there's one exit that can't be captured. i won't spoil the exit.",
    voice: "house",
    href: "/essay",
  },

  // ── the house's own words ──────────────────────────────────────
  {
    id: "companion-self",
    triggers: ["who are you", "what are you", "your name"],
    answer:
      "a small keeper of this house. aayush made me from spare warmth and a walking clip. i know the rooms, and a few true things he wrote down.",
    voice: "house",
    gesture: "nod",
  },
  {
    id: "are-you-ai",
    triggers: ["are you an ai", "chatgpt", "are you real", "are you alive"],
    answer:
      "mostly a map with manners — the signed answers, aayush wrote. when you ask past my map, i'm allowed to improvise a little, and i always say so.",
    voice: "house",
  },
  {
    id: "capabilities",
    triggers: ["help", "what can you do", "commands", "how does this work"],
    answer:
      "ask me about aayush, or name a place — i'll walk you there. the nav bar works too, but then you'd be walking alone.",
    voice: "house",
  },
  {
    id: "hello",
    triggers: ["hello", "hi", "hey", "namaste", "good morning", "good evening"],
    answer: "namaste. it's warm in here — where shall we start?",
    voice: "house",
    gesture: "nod",
  },
  {
    id: "pulse",
    triggers: ["the line", "pulse", "hairline", "what is that line"],
    answer:
      "the little line under the welcome? the house's pulse — it breathes with the dallas sky and goes still when you look at it closely. attention does that to things here.",
    voice: "house",
  },
  {
    id: "remember-me",
    triggers: ["do you remember me", "memory line", "back again", "remember"],
    answer:
      "the house remembers your visits — in your browser, nowhere else. we don't keep what isn't ours.",
    voice: "house",
  },
];

// off the map: honest about the edges, never apologetic-robotic
export const VOICE_FALLBACK = {
  answer:
    "that one's past my little map — i only know this house and the person who built it. he's easy to find at the doorstep, though. come, i'll take you.",
  voice: "house" as const,
  go: "links",
};
