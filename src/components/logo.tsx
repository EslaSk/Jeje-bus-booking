import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="Jeje home">
      <span className="relative grid size-9 place-items-center rounded-xl border border-accent/40 bg-accent/10 shadow-[0_0_20px_-6px_rgb(46_242_176/0.8)] transition-shadow group-hover:shadow-[0_0_26px_-4px_rgb(46_242_176/0.9)]">
        {/* front view of a bus */}
        <svg viewBox="0 0 24 24" className="size-5 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="4" y="3" width="16" height="15" rx="3.5" />
          <path d="M4 11h16M8 21v-3M16 21v-3" strokeLinecap="round" />
          <circle cx="8" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="16" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">
        Jeje<span className="text-accent">.</span>
      </span>
    </Link>
  );
}
