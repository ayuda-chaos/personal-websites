import Link from "next/link";
import type { Metadata } from "next";
import { ESSAY, ESSAY_TITLE, ESSAY_DEK } from "@/lib/essay";

export const metadata: Metadata = {
  title: `${ESSAY_TITLE} · Aayush Timalsina`,
  description: ESSAY_DEK,
};

// A quiet reading room. Nothing but the essay and a way back.
export default function EssayPage() {
  return (
    <main className="essay-reading mx-auto max-w-[760px] px-5 py-12 sm:px-8 sm:py-20">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center t-label text-ink-soft transition-colors hover:text-accent"
      >
        ← back
      </Link>

      <header className="mt-10 mb-10 border-b border-border pb-8 sm:mt-14 sm:mb-14 sm:pb-12">
        <h1 className="t-display">{ESSAY_TITLE}</h1>
        <p className="essay-dek mt-6 t-body italic">{ESSAY_DEK}</p>
      </header>

      <article className="flex flex-col gap-6">
        {ESSAY.map((block, i) => {
          if (block.type === "hr") {
            return <hr key={i} className="my-8 border-0 border-t border-border" />;
          }
          if (block.type === "h") {
            return (
              <h2 key={i} className="essay-section-title mt-8">
                {block.text}
              </h2>
            );
          }
          if (block.type === "pull") {
            return (
              <blockquote
                key={i}
                className="essay-pull my-4 border-l-2 border-accent py-1 pl-6 italic"
              >
                {block.text}
              </blockquote>
            );
          }
          return (
            <p key={i} className="t-body">
              {block.text}
            </p>
          );
        })}
      </article>

      <footer className="mt-24 border-t border-border pt-10 text-center">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center t-label text-ink-soft transition-colors hover:text-accent"
        >
          ← back to the beginning
        </Link>
      </footer>
    </main>
  );
}
