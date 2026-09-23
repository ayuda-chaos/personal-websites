import type { VoiceEntry } from "./companionVoice";

// AT-01's authored reflections, not quotations or additional personal facts.
// Used only when a live provider cannot answer a reflective question.
const reflections: { pattern: RegExp; entry: VoiceEntry }[] = [
  {
    pattern: /\b(memory|remember|understanding|wisdom)\b/,
    entry: {
      id: "reflection-understanding", voice: "house", go: "journey", triggers: [],
      answer: "Memory can preserve what happened without changing how we understand it. Understanding begins when the remembered thing changes what we notice, expect, or do. You might remember every word of an argument and still miss what the other person was asking for. The record is accurate; the relationship remains unseen.\n\nThat distinction gives Aayush’s interest in memory a useful question: what would make a system revise an interpretation, rather than simply retrieve it? More storage alone cannot answer that. A memory that is never reconsidered can make a mistake more durable.\n\nBut forgetting is not automatically wisdom, either. Without a reliable record, we can rewrite the past to protect our preferred picture of ourselves. Perhaps understanding needs both fidelity and flexibility: enough memory to resist self-deception, enough openness to admit that its meaning was incomplete.\n\nA practical test is to ask of something you know well: what does this help me see differently today? If the answer is only that you can repeat it, the information may have arrived before the understanding.",
    },
  },
  {
    pattern: /\b(free will|freedom|attention|meditation|awareness|reaction)\b/,
    entry: {
      id: "reflection-freedom", voice: "house", go: "mind", triggers: [],
      answer: "There are at least two questions hidden inside freedom: whether our actions have causes, and whether we can notice those causes before obeying them. The second is a practical question even when the first remains unsettled.\n\nImagine receiving a message that feels insulting. Before you have chosen anything, the body tightens and a reply begins composing itself. Noticing that movement does not erase anger. It may give you enough space to decide whether this particular reply serves what you care about. Aayush’s account of Vipassana describes that widening gap between sensation and response.\n\nThe complication is that attention does not cancel exhaustion, poverty, illness, or another person’s power over you. Calling everyone inwardly free can become a way of ignoring what constrains them. An honest account has to hold both: circumstances shape the choices available, and practice can sometimes change how we meet those choices.\n\nSo awareness need not promise a life without reactions. Its more modest possibility is that a reaction does not always have to become an instruction. That is a small kind of freedom, but it can alter a conversation, a habit, or the direction of a day.",
    },
  },
  {
    pattern: /\b(consciousness|conscious|sentien\w*|ai|artificial intelligence)\b/,
    entry: {
      id: "reflection-consciousness", voice: "house", go: "writing", triggers: [],
      answer: "A system can describe an experience convincingly without that description settling whether it has the experience. That is the difficult distinction in conversations about AI: observable ability and subjective life are related questions, but they are not interchangeable.\n\nWhen a model reflects a thought back in a clearer form, the recognition you feel is real. Yet the feeling of being understood is evidence about the encounter, not a direct view into the system’s inner life. A novel can also make us feel recognized. This does not make the encounter empty; it asks us to be careful about what we infer from it.\n\nThe opposite shortcut is to declare that a manufactured system could never have experience simply because it was manufactured. That also goes beyond what the distinction establishes. Uncertainty requires resisting both easy conclusions.\n\nAayush’s mirror metaphor offers another direction: what do these encounters reveal about our own criteria for understanding? Do we mean producing the right words, being changed by another person, or sharing something it feels like to be alive? Before asking whether AI has crossed the boundary, it helps to notice how many different boundaries we have drawn.",
    },
  },
  {
    pattern: /\b(desire|success|ambition|identity|enough|purpose|meaning)\b/,
    entry: {
      id: "reflection-desire", voice: "house", go: "thoughts", triggers: [],
      answer: "Wanting something and asking it to prove your worth can feel identical from the inside. Both can produce discipline and long hours. The difference often appears after an achievement: does it satisfy a particular wish, or immediately become insufficient evidence that you matter?\n\nConsider building something useful. There is pleasure in the craft, responsibility to the people using it, and perhaps a wish to be admired. Those motives can coexist. Examining them does not require pretending that ambition is impure; it means noticing which motive gets to decide when enough is enough.\n\nThere is a danger in the opposite direction, too. Saying that success means nothing can protect us from the vulnerability of trying. Detachment can become another identity to defend. The question is not simply whether to pursue a goal, but whether you can pursue it without making the whole of yourself depend on its outcome.\n\nOne useful experiment is to imagine the work continuing without an audience. What still feels worth doing? The answer need not be noble or permanent. It may simply reveal which part of the desire belongs to the work, and which part belongs to the hope of being seen.",
    },
  },
  {
    pattern: /\b(love|relationship|recognition|attachment)\b/,
    entry: {
      id: "reflection-love", voice: "house", go: "thoughts", triggers: [],
      answer: "Love becomes difficult to distinguish from possession when another person is asked to keep confirming who we think we are. We may call it closeness while quietly requiring them to remain the version of themselves that makes us feel secure.\n\nRecognition asks something more demanding: can I keep seeing this person when they disagree with me, change, or want a life I did not imagine for them? That does not mean accepting every action. Boundaries are part of taking both people seriously; self-erasure is not proof of care.\n\nFor example, listening to someone’s disappointment without immediately defending your intentions can be an act of love. You allow their experience to exist before deciding what it means about you. But listening also leaves room to say that their interpretation is incomplete. Neither person has to disappear for the encounter to be honest.\n\nPerhaps the useful tension is between the wish to be close and the willingness to let the other remain distinct. Aayush’s raw writing explores love as recognition. This is one way to examine that idea: does our care make another person more visible, or only make our preferred image of them harder to escape?",
    },
  },
];

export function matchReflection(question: string): VoiceEntry | null {
  // Personal facts and exact room commands continue through the original resolver.
  if (!/\b(why|how|what|explain|explore|meaning|deeper|deeply|think|discuss|philosoph\w*)\b/.test(question)) return null;
  if (/\b(his|he|aayush|your|you)\b/.test(question)) return null;
  return reflections.find(({ pattern }) => pattern.test(question))?.entry ?? null;
}
