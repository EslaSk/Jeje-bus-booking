"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/operator", label: "Dashboard" },
  { href: "/operator/trips", label: "Trips" },
  { href: "/operator/routes", label: "Routes" },
  { href: "/operator/vehicles", label: "Vehicles" },
  { href: "/operator/promos", label: "Promo codes" },
];

/** Highlights the current section. usePathname is runtime data, so wrap this in Suspense. */
export function OperatorNav() {
  return <OperatorNavLinks pathname={usePathname()} />;
}

/** The same links with nothing highlighted: the Suspense fallback. */
export function OperatorNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Operator console" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {LINKS.map((link) => {
        const active = pathname !== null && (link.href === "/operator" ? pathname === link.href : pathname.startsWith(link.href));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              active ? "bg-accent/12 text-accent shadow-[inset_0_0_0_1px_rgb(46_242_176/0.35)]" : "text-mist-300 hover:bg-white/5 hover:text-mist-100"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
