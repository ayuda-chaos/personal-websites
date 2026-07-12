import { FOOTER_PLACE, FOOTER_NOTE } from "@/lib/content";

/** Minimal, considered. The dot bookends the hero's breath. */
export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-[800px] items-center justify-between gap-4 px-6 py-14">
        <span className="t-label">{FOOTER_PLACE}</span>
        <span className="animate-soft-breath h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="t-label italic text-ink-soft">{FOOTER_NOTE}</span>
      </div>
    </footer>
  );
}
