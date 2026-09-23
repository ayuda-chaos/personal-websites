/** An instrument-panel field label: mono, with a hairline channel to the right. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-7 flex items-center gap-4 md:mb-10">
      <span className="h-1 w-1 shrink-0 bg-accent" />
      <span className="t-label">{children}</span>
      <span className="h-px flex-1 bg-divider" />
    </div>
  );
}
