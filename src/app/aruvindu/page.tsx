import Link from "next/link";
import type { Metadata } from "next";
import { Fragment } from "react";
import { ARUVINDU, ARUVINDU_LEAD, plain } from "@/lib/aruvindu";
import { WORK_LEAD } from "@/lib/content";
import { AvInline, lengthLabel } from "@/components/AvInline";
import { AruvinduRail } from "@/components/AruvinduRail";

const doc = ARUVINDU;
const length = lengthLabel(WORK_LEAD.length, doc.parts.length, doc.minutes);
const items = doc.parts.map(({ id, numeral, title }) => ({ id, numeral, title }));

export const metadata: Metadata = {
  title: `${WORK_LEAD.name} · ${doc.tagline}`,
  description: ARUVINDU_LEAD.lede ? plain(ARUVINDU_LEAD.lede) : doc.tagline,
  openGraph: {
    title: `${WORK_LEAD.name} · ${doc.tagline}`,
    description: ARUVINDU_LEAD.lede ? plain(ARUVINDU_LEAD.lede) : doc.tagline,
    type: "article",
  },
};

/**
 * AruVindu (v36) — the owner's main work, read in full. His text is verbatim
 * (src/lib/aruvindu.ts); this page only sets it. One mark carries the design:
 * the Bindu — the point his text names as "the source from which multiplicity
 * may be understood to unfold" — opens the title, breaks the parts, and closes
 * the page. Server-rendered like /essay, so it is crawlable and shareable.
 */
export default function AruvinduPage() {
  return (
    <main className="av-page">
      <Link href="/#work" className="av-back">
        {WORK_LEAD.back}
      </Link>

      <header className="av-hero">
        <span className="av-point" aria-hidden />
        <h1 className="av-wordmark">{doc.title}</h1>
        <p className="av-tagline">{doc.tagline}</p>
        <p className="av-length">{length}</p>
      </header>

      <div className="av-body">
        <AruvinduRail items={items} label={WORK_LEAD.pageContents} />

        <article className="av-text">
          <details className="av-toc">
            <summary>{WORK_LEAD.pageContents}</summary>
            <ol>
              {items.map((it) => (
                <li key={it.id}>
                  <a href={`#${it.id}`}>
                    <span className="av-rail-num">{it.numeral ?? ""}</span>
                    <span>{it.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </details>

          {doc.parts.map((part, pi) => (
            <Fragment key={part.id}>
              {pi > 0 && <div className="av-ornament" aria-hidden><span /></div>}
              <section id={part.id} className="av-part" aria-labelledby={`${part.id}-h`}>
                <h2 id={`${part.id}-h`} className="av-part-title">
                  {part.numeral && <span className="av-numeral">{part.numeral}</span>}
                  <span className="essay-section-title">{part.title}</span>
                </h2>
                {part.blocks.map((b, i) => {
                  if (b.type === "sub")
                    return (
                      <h3 key={i} id={b.id} className="av-sub">
                        {b.text}
                      </h3>
                    );
                  if (b.type === "statement")
                    return (
                      <p key={i} className="av-statement">
                        <AvInline text={b.text} />
                      </p>
                    );
                  return (
                    <p key={i} className="t-body av-p">
                      <AvInline text={b.text} />
                    </p>
                  );
                })}
              </section>
            </Fragment>
          ))}

          {doc.close && (
            <footer className="av-close">
              <span className="av-point" aria-hidden />
              <p className="av-close-name">{doc.close.name}</p>
              <p className="av-tagline">{doc.close.tagline}</p>
            </footer>
          )}
        </article>
      </div>

      <footer className="av-foot">
        <Link href="/#work" className="av-back">
          {WORK_LEAD.back}
        </Link>
      </footer>
    </main>
  );
}
