import { FOOTER_PLACE, FOOTER_NOTE } from "@/lib/content";

/** Minimal, considered. The dot bookends the hero's breath. */
export function Footer() {
  return (
    <footer className="site-footer border-t border-border">
      <div className="mx-auto flex max-w-[800px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-10 sm:px-6 sm:py-14">
        <span className="t-label">{FOOTER_PLACE}</span>
        <span className="animate-soft-breath h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="t-label text-ink-soft">{FOOTER_NOTE}</span>
      </div>
    </footer>
  );
}
