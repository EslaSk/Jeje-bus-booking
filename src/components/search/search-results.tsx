import { io } from "next/cache";
import Link from "next/link";
import { AlertIcon, ArrowRightIcon, SwapIcon } from "@/components/icons";
import { formatNaira } from "@/lib/money";
import { dateStripStart, MAX_DAYS_AHEAD, parseSearchParams, searchHref, type ParsedSearch } from "@/lib/search";
import { addDays, daysBetween, formatLongDate, formatShortDate, lagosDateString } from "@/lib/time";
import { getRoutes, getRoutesByVehicleType, getScheduledVehicleTypes, getTripDays, searchTrips } from "@/lib/trips";
import type { RouteSummary } from "@/lib/types";
import { DateStrip } from "./date-strip";
import { SearchForm } from "./search-form";
import { SearchFormSkeleton } from "./search-form-skeleton";
import { TripCardSkeleton } from "./trip-card";
import { TripResults } from "./trip-results";
import { getLocale } from "@/lib/i18n/server";
import { searchLabels } from "@/lib/i18n/search-labels";

const sameCity = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export async function SearchResults({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  await io(); // "today" is read per request, never baked into the static shell
  const today = lagosDateString();
  const maxDate = addDays(today, MAX_DAYS_AHEAD);
  const parsed = parseSearchParams(raw, today);
  const [routes, vehicleTypes, locale] = await Promise.all([getRoutes(), getScheduledVehicleTypes(), getLocale()]);

  const form = (
    <div className="card p-3">
      <SearchForm
        variant="compact"
        routes={routes}
        today={today}
        maxDate={maxDate}
        vehicleTypes={vehicleTypes}
        defaults={parsed.ok ? parsed.query : parsed.partial}
        labels={searchLabels(locale)}
      />
    </div>
  );

  if (!parsed.ok) {
    return (
      <div className="space-y-6">
        {form}
        <InvalidSearch reason={parsed.reason} />
      </div>
    );
  }

  const { date, vehicle } = parsed.query;
  const route = routes.find((r) => sameCity(r.origin, parsed.query.from) && sameCity(r.destination, parsed.query.to));
  if (!route) {
    return (
      <div className="space-y-6">
        {form}
        <NoRoute from={parsed.query.from} to={parsed.query.to} date={date} vehicle={vehicle} routes={routes} />
      </div>
    );
  }

  const stripStart = dateStripStart(date, today);
  const stripLength = Math.min(7, daysBetween(stripStart, maxDate) + 1);
  const [trips, days, routesByVehicle] = await Promise.all([
    searchTrips(route.origin, route.destination, date),
    getTripDays(route.origin, route.destination, stripStart, stripLength),
    getRoutesByVehicleType(),
  ]);

  return (
    <div className="space-y-6">
      {form}

      <header className="flex flex-col gap-1 pt-2">
        <p className="text-sm text-mist-400">{formatLongDate(date)}</p>
        <h1 className="flex flex-wrap items-center gap-x-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {route.origin}
          <ArrowRightIcon className="size-6 text-accent" aria-label="to" />
          {route.destination}
        </h1>
        <p className="text-sm text-mist-400">
          {route.originTerminal} to {route.destinationTerminal} · {route.distanceKm.toLocaleString("en-NG")} km
        </p>
      </header>

      <DateStrip from={route.origin} to={route.destination} vehicle={vehicle} selected={date} today={today} maxDate={maxDate} days={days} />

      {trips.length > 0 ? (
        <TripResults
          trips={trips}
          vehicleTypes={vehicleTypes}
          initialVehicle={vehicle}
          routesByVehicle={routesByVehicle}
          date={date}
        />
      ) : (
        <NoTripsThatDay route={route} date={date} vehicle={vehicle} today={today} maxDate={maxDate} />
      )}
    </div>
  );
}

/** Nothing left on the chosen day: point to the next day with seats. */
async function NoTripsThatDay({
  route,
  date,
  vehicle,
  today,
  maxDate,
}: {
  route: RouteSummary;
  date: string;
  vehicle?: string;
  today: string;
  maxDate: string;
}) {
  const lookahead = Math.max(0, Math.min(21, daysBetween(date, maxDate)));
  const ahead = lookahead > 0 ? await getTripDays(route.origin, route.destination, addDays(date, 1), lookahead) : [];
  const next = ahead.find((d) => d.tripCount > 0);

  return (
    <EmptyState
      title={date === today ? "No more departures today" : `No trips on ${formatShortDate(date)}`}
      body={
        date === today
          ? `Today's trips from ${route.origin} to ${route.destination} have left or are full.`
          : `There are no trips with free seats from ${route.origin} to ${route.destination} on this day.`
      }
    >
      {next && (
        <Link href={searchHref({ from: route.origin, to: route.destination, date: next.date, vehicle })} className="btn-primary">
          Next available: {formatShortDate(next.date)}
          {next.minPriceNgn !== null && ` from ${formatNaira(next.minPriceNgn)}`}
          <ArrowRightIcon className="size-4" />
        </Link>
      )}
    </EmptyState>
  );
}

function NoRoute({
  from,
  to,
  date,
  vehicle,
  routes,
}: {
  from: string;
  to: string;
  date: string;
  vehicle?: string;
  routes: RouteSummary[];
}) {
  const fromHere = routes.filter((r) => sameCity(r.origin, from));
  const reverse = routes.find((r) => sameCity(r.origin, to) && sameCity(r.destination, from));
  return (
    <EmptyState
      title={`We don't run ${from} to ${to} yet`}
      body={
        fromHere.length > 0
          ? `Here is where you can go from ${fromHere[0].origin}:`
          : "Pick a departure city from the list to see where we go."
      }
    >
      <div className="flex flex-wrap justify-center gap-2">
        {fromHere.map((r) => (
          <Link key={r.id} href={searchHref({ from: r.origin, to: r.destination, date, vehicle })} className="btn-ghost">
            {r.origin} → {r.destination}
          </Link>
        ))}
        {reverse && fromHere.length === 0 && (
          <Link href={searchHref({ from: reverse.origin, to: reverse.destination, date, vehicle })} className="btn-ghost">
            <SwapIcon className="size-4 rotate-90" />
            {reverse.origin} → {reverse.destination}
          </Link>
        )}
      </div>
    </EmptyState>
  );
}

const INVALID_COPY: Record<Exclude<ParsedSearch, { ok: true }>["reason"], { title: string; body: string }> = {
  missing: { title: "Where are you heading?", body: "Choose where you are leaving from and where you are going." },
  "same-city": { title: "Pick two different cities", body: "Your departure and destination are the same." },
  "bad-date": { title: "That date doesn't look right", body: "Choose a travel date from the calendar." },
  "past-date": { title: "That date has passed", body: "Choose today or a later date." },
  "too-far": {
    title: "That's a bit too far ahead",
    body: `Trips can be booked up to ${MAX_DAYS_AHEAD} days ahead.`,
  },
};

function InvalidSearch({ reason }: { reason: Exclude<ParsedSearch, { ok: true }>["reason"] }) {
  const copy = INVALID_COPY[reason];
  return <EmptyState title={copy.title} body={copy.body} tone={reason === "missing" ? "neutral" : "warning"} />;
}

function EmptyState({
  title,
  body,
  tone = "neutral",
  children,
}: {
  title: string;
  body: string;
  tone?: "neutral" | "warning";
  children?: React.ReactNode;
}) {
  return (
    <section className="card flex flex-col items-center gap-4 px-6 py-12 text-center" aria-live="polite">
      <span
        className={`grid size-14 place-items-center rounded-2xl ${
          tone === "warning" ? "bg-held/10 text-held" : "bg-accent/10 text-accent"
        }`}
      >
        {tone === "warning" ? <AlertIcon className="size-6" /> : <EmptyRoadIcon />}
      </span>
      <div className="space-y-1.5">
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <p className="mx-auto max-w-md text-mist-300">{body}</p>
      </div>
      {children}
    </section>
  );
}

function EmptyRoadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 3 4 21M16 3l4 18M12 4v2M12 10v3M12 17v3" strokeLinecap="round" />
    </svg>
  );
}

export function SearchResultsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Searching for trips…
      </span>
      <div className="card p-3">
        <SearchFormSkeleton compact />
      </div>
      <div className="space-y-2 pt-2">
        <div className="skeleton h-4 w-44" />
        <div className="skeleton h-10 w-72 max-w-full" />
        <div className="skeleton h-4 w-60" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton h-[4.5rem] flex-1" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, i) => (
          <TripCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
