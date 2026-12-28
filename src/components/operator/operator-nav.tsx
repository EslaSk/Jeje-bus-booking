"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/operator", label: "Dashboard" },
  { href: "/operator/trips", label: "Trips" },
  { href: "/operator/routes", label: "Routes" },
  { href: "/operator/vehicles", label: "Vehicles" },
  { href: "/operator/drivers", label: "Drivers" },
  { href: "/operator/parcels", label: "Parcels" },
  { href: "/operator/charters", label: "Charters" },
  { href: "/operator/inbox", label: "Inbox" },
  { href: "/operator/reviews", label: "Reviews" },
];

/** Money and settings: owners only (the database enforces it too). */
const OWNER_LINKS = [
  { href: "/operator/promos", label: "Promo codes" },
  { href: "/operator/team", label: "Team" },
  { href: "/operator/settings", label: "Settings" },
];

/** Highlights the current section. usePathname is runtime data, so wrap this in Suspense. */
export function OperatorNav({ owner }: { owner: boolean }) {
  return <OperatorNavLinks pathname={usePathname()} owner={owner} />;
}

/** The same links with nothing highlighted: the Suspense fallback. */
export function OperatorNavLinks({ pathname, owner = false }: { pathname: string | null; owner?: boolean }) {
  return (
    <nav aria-label="Operator console" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {[...LINKS, ...(owner ? OWNER_LINKS : [])].map((link) => {
        const active = pathname !== null && (link.href === "/operator" ? pathname === link.href : pathname.startsWith(link.href));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              active ? "bg-accent/12 text-accent shadow-[inset_0_0_0_1px_rgb(214_178_94/0.35)]" : "text-mist-300 hover:bg-white/5 hover:text-mist-100"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
