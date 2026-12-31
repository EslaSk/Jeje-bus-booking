import type { CSSProperties } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { ArrowRightIcon, RouteIcon } from "@/components/icons";
import { HUB_CITY } from "@/lib/constants";
import { searchHref } from "@/lib/search";
import { lagosDateString } from "@/lib/time";
import { getRoutes } from "@/lib/trips";

/** Routes out of the Abuja hub as cards, then every other route as a quick link. */
/** Route cards cycle through the colour mix. */
const TONES = ["var(--color-accent)", "var(--color-coral)", "var(--color-emerald)", "var(--color-sky)", "var(--color-violet)"];

export async function PopularRoutes() {
  await io();
  const routes = await getRoutes();
  const today = lagosDateString();
  const hub = routes.filter((r) => r.origin === HUB_CITY).sort((a, b) => b.distanceKm - a.distanceKm);
  const others = routes.filter((r) => r.origin !== HUB_CITY && r.destination !== HUB_CITY);

  if (routes.length === 0) {
    return <p className="text-mist-400">No routes are running yet. Check back soon.</p>;
  }

  return (
    <div className="space-y-6">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {hub.map((r, i) => (
          <li key={r.id} style={{ animationDelay: `${i * 60}ms` }} className="motion-safe:animate-fade-up">
            <Link
              href={searchHref({ from: r.origin, to: r.destination, date: today })}
              style={{ "--tone": TONES[i % TONES.length] } as CSSProperties}
              className="card group flex h-full flex-col gap-4 border-t-4 border-t-(--tone)! p-5 transition duration-300 hover:border-accent/40 motion-safe:hover:-translate-y-0.5"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-accent/10 text-accent">
                <RouteIcon className="size-5" />
              </span>
              <span>
                <span className="block text-sm text-mist-400">{r.origin} to</span>
                <span className="font-display text-2xl font-semibold tracking-tight">{r.destination}</span>
              </span>
              <span className="mt-auto flex items-center justify-between text-sm text-mist-400">
                <span>
                  {r.distanceKm.toLocaleString("en-NG")} km · {r.destinationTerminal}
                </span>
                <ArrowRightIcon className="size-4 text-accent transition-transform motion-safe:group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="mr-1 text-mist-400">Also running:</span>
          {others.map((r) => (
            <Link
              key={r.id}
              href={searchHref({ from: r.origin, to: r.destination, date: today })}
              className="rounded-full border border-white/10 px-3 py-1.5 text-mist-300 transition hover:border-accent/50 hover:text-accent"
            >
              {r.origin} → {r.destination}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function PopularRoutesSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="card space-y-4 p-5">
          <div className="skeleton size-10" />
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-7 w-32" />
          <div className="skeleton h-4 w-40" />
        </div>
      ))}
    </div>
  );
}
