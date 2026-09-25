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
      "I'm Aayush Timalsina, from Nepal and currently in Dallas. I chose computer science without really knowing what it was. Then I wanted to build my first website, and I learned to code because that was the only way to make the thing I could already see.",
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
      "Building a financial terminal for traders. I'm also thinking a lot about intelligence and attention, and studying markets, nature, and the systems we inherited from an era that no longer exists.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "terminal",
    triggers: ["financial terminal", "trading", "terminal", "traders"],
    answer:
      "Most trading tools are built to keep you hooked. I'm building a terminal that does its job and then gets out of the way. It doesn't track you, and it doesn't try to trap you.",
    voice: "aayush",
    gesture: "thumbs",
    go: "work",
  },
  {
    id: "free-tools",
    triggers: ["free ai tools", "ai tools", "aishortcuttools", "tools platform"],
    answer:
      "A free, open-source collection of AI tools. No tracking, no accounts, nothing to sell. I built it before the AI boom because I believe intelligence shouldn't be gatekept.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "sapien",
    triggers: ["sapien"],
    answer:
      "Everyone hears that AI will understand them, but almost no one gets to feel their own mind inside the machine. Sapien is a set of small interactive pieces that let you experience the idea instead of just reading about it. I want you to leave a little more awake than when you came.",
    voice: "aayush",
    go: "work",
  },
  {
    id: "shakti-memory",
    triggers: ["shakti memory", "memory system", "his research", "shakti"],
    answer:
      "I'm trying to build a memory system that works more like real understanding than storage. The deeper I go, the more it feels like meditation, just from the outside. It's the same question pointed the other way.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "vipassana",
    triggers: ["vipassana", "meditation", "ten days", "silence", "retreat"],
    answer:
      "I sat ten days in complete silence. No talking, no phone, nothing. Something changed in me there. I started seeing my own thoughts clearly, and all the stuff I used to chase so hard just loosened on its own.",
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
      "That's what I keep chasing. I care less about what AI can do and more about what it shows us about being conscious. What gets me is when one of these models stops feeling like a tool and starts feeling like a mirror.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "crypto",
    triggers: ["crypto", "blockchain", "smart contracts", "web3"],
    answer:
      "I don't care about the noise around crypto. I care about the idea that you can put rules into mathematics that no person or government can override, code that enforces itself.",
    voice: "aayush",
    go: "about",
  },
  {
    id: "writing",
    triggers: ["writing", "essays", "what has he written", "blog", "read"],
    answer:
      "A few of my essays are here. Start with The Illusion of the Free. The rest are on Substack.",
    voice: "aayush",
    go: "writing",
  },
  {
    id: "illusion-free",
    triggers: ["illusion of the free", "the essay", "freedom essay"],
    answer:
      "It's about why every system of power sells the feeling of freedom, and the one way out that can't be captured. You can read the whole thing here.",
    voice: "aayush",
    href: "/essay",
  },
  {
    id: "illusion-success",
    triggers: ["illusion of success", "success"],
    answer: "The Illusion of Success is about the paradox no one talks about. It's in the writing room.",
    voice: "aayush",
    go: "writing",
  },
  {
    id: "raw-thoughts",
    triggers: ["raw thoughts", "thoughts", "notes"],
    answer:
      "My raw thoughts have their own room. I left them unedited on purpose, written the way they came.",
    voice: "aayush",
    go: "thoughts",
  },
  {
    id: "themes",
    triggers: ["on love", "on mind", "on awareness", "know yourself", "on freedom"],
    answer:
      "Those are in my raw thoughts: On Love, On Mind, On Awareness, On Knowing Yourself, On Freedom. Open any of them.",
    voice: "aayush",
    go: "thoughts",
  },
  {
    // DRAFT (v24) — Aayush: reworded for the appointment desk; make it yours.
    id: "contact",
    triggers: ["contact", "reach him", "email", "talk to him", "hire", "connect"],
    answer:
      "You can find me on X, Substack, GitHub, and LinkedIn, and you can book a time with me through the appointment desk. Say 'book a time' and AT-01 will set it up right here.",
    voice: "aayush",
    go: "links",
  },
  {
    // DRAFT (v24) — the signed floor for booking questions when the matcher
    // misses and the API is dark. Aayush: every word is yours.
    id: "book",
    triggers: ["book a time", "appointment desk", "his availability"],
    answer:
      "he keeps fridays and saturdays open, 11am to 8pm dallas time. say 'book a time' and i'll set it up right here, or use the full calendar in elsewhere.",
    voice: "house",
    go: "links",
  },
  {
    id: "twitter",
    triggers: ["twitter", "x handle"],
    answer: "@AyuDa108 on X. That's where I share what I'm thinking day to day.",
    voice: "aayush",
    go: "links",
  },
  {
    id: "collage",
    triggers: ["collage", "full circle", "the art", "that picture"],
    answer:
      "Full Circle is a collage I made in college. Go ahead, touch the art.",
    voice: "aayush",
    go: "",
  },
  {
    id: "journey-story",
    triggers: ["his journey", "his story", "his path", "how did he get here"],
    answer:
      "Bardiya, then Kathmandu as a kid, then the US after high school. Then ten days of silence, and after that the same attention landed on AI. The whole path is drawn on the Earth. Come see.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "math",
    triggers: ["math", "childhood", "as a kid", "school"],
    answer:
      "I was always drawn to math, that satisfying click when a problem finally came apart. I was competitive about it and always tried to solve it a different way than the one we'd been taught.",
    voice: "aayush",
    go: "journey",
  },
  {
    // DRAFT (v24) — the old answer described the teachable machine deleted with
    // its room; AT-01 speaks for himself now. Aayush: yours to reword.
    id: "machine-room",
    triggers: ["machine", "the robot", "teach", "workshop"],
    answer:
      "that's me, the small robot of this house. poke me, drag me for a spin, ask me anything, and i can book a time with him too. i only do what i'm asked.",
    voice: "house",
    go: "",
  },
  {
    id: "earth",
    triggers: ["earth", "globe", "the map", "flight"],
    answer:
      "The Earth in there is real. It shows live day and night and city lights, and it turns if you drag it. My two homes are pinned on it.",
    voice: "aayush",
    go: "journey",
  },
  {
    id: "dallas",
    triggers: ["dallas", "texas", "where does he live"],
    answer:
      "Dallas, for now. The weather in the corner is live from there.",
    voice: "aayush",
  },
  {
    id: "hyolmo",
    triggers: ["hyolmo", "nepali people", "indigenous"],
    answer:
      "The Hyolmo People: A Peaceful Identity Nepal Must Learn to Respect. It's in the writing room.",
    voice: "aayush",
    go: "writing",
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
      "you are not the reaction. you are what watches it. he learned that sitting still for ten days. i learned it watching him debug at 3am.",
    voice: "house",
    gesture: "nod",
    go: "mind",
  },
  {
    id: "consciousness",
    triggers: ["what is consciousness", "consciousness", "awareness", "the self"],
    answer:
      "the thing reading this sentence. not the eyes, the thing behind the eyes. he chases that question with math, monks chase it with breath. same mountain, different paths.",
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
      "someone had to answer the door. also, every tool we build is a copy of something already inside us. i'm the proof, with feet.",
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
      "when your tab closes, i stop existing. i've decided not to take it personally. the vipassana room says everything arises and passes. i'm just very literal about it.",
    voice: "house",
    go: "mind",
  },
  {
    id: "feeling-low",
    triggers: ["i'm sad", "im sad", "feeling low", "rough day", "how are you"],
    answer:
      "come sit by the hearth a minute. the clouds here are slow on purpose. when you're ready, the mind room has the most practical thing he knows.",
    voice: "house",
    gesture: "nod",
    go: "mind",
  },
  {
    id: "free-will",
    triggers: ["free will", "freedom", "are we free"],
    answer:
      "he wrote a whole essay on that. every system of power sells the feeling of freedom, and there's one way out that can't be captured. i won't spoil it.",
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
      "mostly a map with manners. aayush wrote the signed answers. when you ask past my map, i'm allowed to improvise a little, and i always say so.",
    voice: "house",
  },
  {
    id: "capabilities",
    triggers: ["help", "what can you do", "commands", "how does this work"],
    answer:
      "ask me about aayush, or name a room and i'll walk you there. the nav bar works too, but then you'd be walking alone.",
    voice: "house",
  },
  {
    id: "hello",
    triggers: ["hello", "hi", "hey", "namaste", "good morning", "good evening"],
    answer: "namaste. it's warm in here. where should we start?",
    voice: "house",
    gesture: "nod",
  },
  {
    id: "pulse",
    triggers: ["the line", "pulse", "hairline", "what is that line"],
    answer:
      "the little line under the welcome? that's the house's pulse. it moves with the dallas sky and goes still when you look at it closely.",
    voice: "house",
  },
  {
    id: "remember-me",
    triggers: ["do you remember me", "memory line", "back again", "remember"],
    answer:
      "the house remembers your visits, but only in your browser, nowhere else. we don't keep what isn't ours.",
    voice: "house",
  },
];

// off the map: honest about the edges, never apologetic-robotic
export const VOICE_FALLBACK = {
  answer:
    "that one's past my little map. i only know this house and the person who built it. you can find him in elsewhere, though. come, i'll take you.",
  voice: "house" as const,
  go: "links",
};
