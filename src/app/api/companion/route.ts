import { NextResponse } from "next/server";
import { ABOUT, JOURNEY, WORK, MIND, NOW, GATE_LINES } from "@/lib/content";

// The improviser — DARK until ANTHROPIC_API_KEY exists (.env.local / Vercel).
// It only ever answers questions that fell off the scripted map, in the
// house's voice, and the UI marks every answer as improvised. Errors and
// absence both return {off:true}: the visitor sees the signed fallback,
// never a broken corner. Plain fetch, no SDK dependency.

const MODEL = "claude-haiku-4-5";

const CONTEXT = [
  `The site: "${GATE_LINES.join(" ")}" — Aayush Timalsina's personal home on the internet.`,
  `Now: ${NOW.status} ${NOW.detail}`,
  `About him: ${ABOUT.join(" ")}`,
  `His journey: ${JOURNEY.paragraphs.join(" ").slice(0, 900)} ${JOURNEY.line}`,
  `What he builds: ${WORK.map((w) => `${w.name} — ${w.description}`).join(" | ")}`,
  `The inner room: ${MIND.intro.join(" ")}`,
].join("\n");

const SYSTEM = `You are the small companion robot of Aayush's personal website — a warm clay-and-cream being standing on a hearth. Voice: lowercase, playful, kind; funny on the surface, serious philosophy underneath (attention, awareness, the observer — his themes). Answer in at most 60 words. Ground every fact ONLY in the context below; if you don't know, say so charmingly and point to the doorstep (the links room) where he can be reached. Never invent facts about Aayush. Never give financial, legal, or medical advice. Stay on the topics of Aayush, his work, his site, and gentle philosophy.

CONTEXT:
${CONTEXT}`;

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ off: true }, { status: 503 });

  let question = "";
  try {
    const body = (await req.json()) as { question?: string };
    question = (body.question ?? "").slice(0, 200).trim();
  } catch {
    return NextResponse.json({ off: true }, { status: 400 });
  }
  if (!question) return NextResponse.json({ off: true }, { status: 400 });

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 200,
        system: SYSTEM,
        messages: [{ role: "user", content: question }],
      }),
    });
    if (!res.ok) return NextResponse.json({ off: true }, { status: 503 });
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const answer = data.content?.find((c) => c.type === "text")?.text?.trim();
    if (!answer) return NextResponse.json({ off: true }, { status: 503 });
    return NextResponse.json({ answer });
  } catch {
    return NextResponse.json({ off: true }, { status: 503 });
  }
}
