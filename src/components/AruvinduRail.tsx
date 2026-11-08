"use client";

import { useEffect, useState } from "react";

type Item = { id: string; numeral: string | null; title: string };

/** /aruvindu's contents rail (≥1180, sticky): the part crossing the upper
 *  reading band is marked. Plain #id anchors — this route has no Lenis. */
export function AruvinduRail({ items, label }: { items: Item[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id ?? "");

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-30% 0px -65% 0px" },
    );
    for (const it of items) {
      const el = document.getElementById(it.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [items]);

  return (
    <nav className="av-rail" aria-label={label}>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} aria-current={active === it.id ? "true" : undefined}>
              <span className="av-rail-num">{it.numeral ?? ""}</span>
              <span>{it.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
