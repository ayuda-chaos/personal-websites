import Link from "next/link";
import { WORK_LEAD } from "@/lib/content";
import { ARUVINDU, ARUVINDU_LEAD } from "@/lib/aruvindu";
import { AvInline, lengthLabel } from "@/components/AvInline";
import type { WorkItem } from "@/types";

/**
 * The Work room's shared parts (v37) — one anatomy for every form the room
 * takes: the wide exhibition's cards, the phone gallery's plates and the
 * no-canvas plates.
 *
 *   name → for whom → THE LINK ROW → description
 *
 * The link row is the one place a piece is opened from, and it sits directly
 * under the name on every plate (it used to be a small pill at the foot of
 * the card, after the description).
 */

export function Status({ status }: { status: WorkItem["status"] }) {
  if (status === "building") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-sm border border-accent/60 px-2.5 py-1 t-label text-accent">
        <span className="now-dot h-1 w-1 rounded-full bg-accent" />
        building
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-sm border border-border px-2.5 py-1 t-label">
      shipped
    </span>
  );
}

/** "https://github.com/x/y" → "github.com": the row names the place, on one line. */
export function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * The link row. With a url it is the plate's one real link ("Open {host}");
 * without one the same slot holds a quiet line, so nobody hunts for a link
 * that isn't there. In the phone gallery its `::before` reaches up over the
 * piece's window (CSS, `.work-staged`), so tapping the piece opens it too —
 * still one link for the keyboard and for screen readers.
 */
export function LinkRow({ item }: { item: WorkItem }) {
  if (!item.url) return <p className="work-go is-quiet">{WORK_LEAD.noLink}</p>;
  const label = WORK_LEAD.open.replace("{host}", host(item.url));
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      className="work-go"
      aria-label={`${label}, ${item.name}`}
    >
      <span className="work-go-label">{label}</span>
      <span className="work-go-arrow" aria-hidden>
        ↗
      </span>
    </a>
  );
}

/** name → for whom → link row. The description follows it in every plate. */
export function PlateHead({ item, titleClass = "" }: { item: WorkItem; titleClass?: string }) {
  return (
    <>
      <h3 className={`t-topic ${titleClass}`}>{item.name}</h3>
      <p className="work-for">{item.forWhom}</p>
      <LinkRow item={item} />
    </>
  );
}

const LENGTH = lengthLabel(WORK_LEAD.length, ARUVINDU.parts.length, ARUVINDU.minutes);

/**
 * AruVindu — the main work (v36). Not a plate: an unboxed lead hung from one
 * gold point (the Bindu his text names) with a thread down its edge, so it
 * reads as the source the four plates come from. Every sentence in it is
 * his, found verbatim in src/lib/aruvindu.ts; only the small labels are
 * WORK_LEAD drafts. `stop` makes it the wide exhibition's first stop.
 *
 * v37: the actions stand directly under the tagline (they used to sit below
 * two paragraphs), and its own two sites are listed beside them.
 */
export function AruvinduLead({ stop }: { stop?: number }) {
  const { lede, mission } = ARUVINDU_LEAD;
  return (
    <article className="av-lead" data-wstop={stop} aria-labelledby="av-lead-name">
      <span className="av-point" aria-hidden />
      <h2 id="av-lead-name" className="t-display av-lead-name">
        {WORK_LEAD.name}
      </h2>
      <p className="av-tagline">{ARUVINDU.tagline}</p>
      <div className="av-acts">
        <Link href="/aruvindu" className="av-cta" draggable={false}>
          <span className="av-cta-mark" aria-hidden />
          {WORK_LEAD.read}
        </Link>
        <span className="t-label">{LENGTH}</span>
      </div>
      <p className="av-sites">
        {WORK_LEAD.sites.map((url) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="av-site">
            {host(url)}
            <span aria-hidden>↗</span>
          </a>
        ))}
      </p>
      {lede && (
        <p className="t-body av-lead-lede">
          <AvInline text={lede} />
        </p>
      )}
      {mission && (
        <p className="av-lead-mission">
          <AvInline text={mission} />
        </p>
      )}
      <details className="av-contents">
        <summary>{WORK_LEAD.contents}</summary>
        <ol>
          {ARUVINDU.parts.map((p) => (
            <li key={p.id}>
              <Link href={`/aruvindu#${p.id}`}>
                <span className="av-rail-num">{p.numeral ?? ""}</span>
                <span>{p.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}
