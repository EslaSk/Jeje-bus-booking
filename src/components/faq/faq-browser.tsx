"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type FaqItem, FAQ_SECTIONS, searchFaq } from "@/lib/faq";

/** Searchable, collapsible questions. Without JavaScript every answer is still there, collapsed. */
export function FaqBrowser() {
  const [query, setQuery] = useState("");
  const sections = searchFaq(query);
  const count = sections.reduce((n, s) => n + s.items.length, 0);

  // Open the question named in the address (/faq#refunds), on first load and when the hash changes.
  useEffect(() => {
    const openFromHash = () => {
      const el = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    // A link followed mid-search: clear the search so the answer is on the page, then open it.
    const onHashChange = () => {
      setQuery("");
      requestAnimationFrame(openFromHash);
    };
    openFromHash();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="space-y-6">
      <div className="relative">
        <label htmlFor="faq-search" className="pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase">
          Search questions
        </label>
        <input
          id="faq-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Refund, luggage, parcel…"
          className="field pt-6"
          aria-describedby="faq-count"
        />
      </div>
      <p id="faq-count" className="text-sm text-mist-400" aria-live="polite">
        {query.trim() ? `${count} question${count === 1 ? "" : "s"} found` : `${count} questions`}
      </p>

      {!query.trim() && (
        <nav aria-label="Topics" className="flex flex-wrap gap-2">
          {FAQ_SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full border border-white/10 px-3 py-1 text-sm text-mist-300 hover:border-accent/50 hover:text-accent">
              {s.title}
            </a>
          ))}
        </nav>
      )}

      {sections.length === 0 ? (
        <div className="card p-6 text-sm">
          <p>No questions match &ldquo;{query.trim()}&rdquo;.</p>
          <p className="mt-1 text-mist-400">
            Try another word, or{" "}
            <Link href="/help" className="text-accent underline-offset-4 hover:underline">
              ask customer care
            </Link>
            .
          </p>
        </div>
      ) : (
        sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24 space-y-2">
            <h2 id={`${s.id}-title`} className="font-display text-xl font-semibold">
              {s.title}
            </h2>
            {s.items.map((item) => (
              <FaqEntry key={item.id} item={item} open={query.trim() !== "" && count <= 3 ? true : undefined} />
            ))}
          </section>
        ))
      )}
    </div>
  );
}

export function FaqEntry({ item, open }: { item: FaqItem; open?: boolean }) {
  return (
    <details
      id={item.id}
      open={open}
      className="card group scroll-mt-24 p-0 open:border-accent/30"
      data-testid={`faq-${item.id}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
        {item.q}
        <span className="text-mist-500 transition-transform group-open:rotate-45" aria-hidden="true">
          +
        </span>
      </summary>
      <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-mist-300">
        <p>{item.a}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {item.link && (
            <Link href={item.link.href} className="text-accent underline-offset-4 hover:underline">
              {item.link.label} →
            </Link>
          )}
          <a href={`/faq#${item.id}`} className="text-xs text-mist-500 underline-offset-4 hover:underline">
            Link to this answer
          </a>
        </p>
      </div>
    </details>
  );
}
