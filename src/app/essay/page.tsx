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
    <main className="mx-auto max-w-[680px] px-6 py-24 sm:py-32">
      <Link
        href="/"
        className="t-label text-ink-soft transition-colors hover:text-accent"
      >
        ← back
      </Link>

      <header className="mt-16 mb-16 border-b border-border pb-12">
        <h1 className="t-topic">{ESSAY_TITLE}</h1>
        <p className="mt-6 t-body italic">{ESSAY_DEK}</p>
      </header>

      <article className="flex flex-col gap-7">
        {ESSAY.map((block, i) => {
          if (block.type === "hr") {
            return <hr key={i} className="my-8 border-0 border-t border-border" />;
          }
          if (block.type === "h") {
            return (
              <h2 key={i} className="mt-8 t-topic">
                {block.text}
              </h2>
            );
          }
          if (block.type === "pull") {
            return (
              <blockquote
                key={i}
                className="my-4 t-topic border-l-2 border-accent py-1 pl-6 italic"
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
          className="t-label text-ink-soft transition-colors hover:text-accent"
        >
          ← back to the beginning
        </Link>
      </footer>
    </main>
  );
}
