import { inlineSegments } from "@/lib/aruvindu";

/** His `**strong**` / `*em*` marks, rendered — shared by /aruvindu (server)
 *  and the Work room's lead (client). No hooks, so it runs in both. */
export function AvInline({ text }: { text: string }) {
  return (
    <>
      {inlineSegments(text).map((s, i) =>
        s.strong ? <strong key={i}>{s.text}</strong> : s.em ? <em key={i}>{s.text}</em> : s.text,
      )}
    </>
  );
}

export const lengthLabel = (template: string, parts: number, min: number) =>
  template.replace("{parts}", String(parts)).replace("{min}", String(min));
