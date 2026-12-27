import Link from "next/link";
import { Suspense } from "react";
import { AccountLink } from "./auth/account-link";
import { BagIcon, RouteIcon, TicketIcon } from "./icons";
import { Logo } from "./logo";
import { T } from "./i18n/t";

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1.5 sm:gap-3">
          <p className="hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs text-mist-400 xl:flex">
            <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden="true" />
            <T k="nav.liveSeats" />
          </p>
          <Link href="/charter" className="btn-ghost px-3 py-1.5 text-sm">
            <RouteIcon className="size-4 text-accent" />
            <span className="max-md:sr-only">
              <T k="nav.hireBus" />
            </span>
          </Link>
          <Link href="/express" className="btn-ghost px-3 py-1.5 text-sm">
            <BagIcon className="size-4 text-accent" />
            <span className="max-md:sr-only">Jeje Express</span>
          </Link>
          <Link href="/bookings" className="btn-ghost px-3 py-1.5 text-sm">
            <TicketIcon className="size-4 text-accent" />
            <span className="max-md:sr-only">
              <T k="nav.findBooking" />
            </span>
          </Link>
          {/* The link reads the current path, which only exists at request time. */}
          <Suspense fallback={<span className="inline-block h-9 w-24" aria-hidden="true" />}>
            <AccountLink />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
