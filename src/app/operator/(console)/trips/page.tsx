import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { TripRows } from "@/components/operator/trip-rows";
import { EmptyState, ListSkeleton, Notice, PageHeader } from "@/components/operator/ui";
import { formatNaira } from "@/lib/money";
import { requireOperator } from "@/lib/operator/auth";
import { listTrips } from "@/lib/operator/data";
import { addDays, formatLongDate, formatShortDate, isDateString, lagosDateString, lagosLocalToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Trips" };

export default function TripsPage(props: PageProps<"/operator/trips">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Trips searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Trips({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const requested = typeof params.date === "string" && isDateString(params.date) ? params.date : null;
  await requireOperator(`/operator/trips${requested ? `?date=${requested}` : ""}`);
  await io();
  const today = lagosDateString();
  const date = requested ?? today;
  const trips = await listTrips(lagosLocalToUtc(date, "00:00")!, lagosLocalToUtc(addDays(date, 1), "00:00")!);
  // Staff get no money figures from the database (revenueNgn is null).
  const revenue = trips.every((t) => t.revenueNgn !== null) ? trips.reduce((sum, t) => sum + (t.revenueNgn ?? 0), 0) : null;
  const sold = trips.reduce((sum, t) => sum + t.seatsSold, 0);
  const seats = trips.reduce((sum, t) => sum + t.seatCount, 0);

  return (
    <>
      <PageHeader
        title="Trips"
        description={`${formatLongDate(date)}${date === today ? " (today)" : ""}`}
        action={{ href: `/operator/trips/new?date=${date}`, label: "Add trip" }}
      />
      {params.deleted === "1" && <Notice>Trip deleted.</Notice>}

      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/operator/trips?date=${addDays(date, -1)}`} className="btn-ghost px-3 py-2 text-sm" aria-label={`Previous day, ${formatShortDate(addDays(date, -1))}`}>
          ← {formatShortDate(addDays(date, -1))}
        </Link>
        <form action="/operator/trips" className="flex items-center gap-2">
          <label htmlFor="trip-date" className="sr-only">
            Show trips on
          </label>
          <input id="trip-date" name="date" type="date" defaultValue={date} className="field w-auto py-2" />
          <button type="submit" className="btn-ghost px-3 py-2 text-sm">
            Go
          </button>
        </form>
        <Link href={`/operator/trips?date=${addDays(date, 1)}`} className="btn-ghost px-3 py-2 text-sm" aria-label={`Next day, ${formatShortDate(addDays(date, 1))}`}>
          {formatShortDate(addDays(date, 1))} →
        </Link>
        {date !== today && (
          <Link href="/operator/trips" className="text-sm text-mist-400 hover:text-accent">
            Today
          </Link>
        )}
      </div>

      {trips.length ? (
        <>
          <p className="text-sm text-mist-400">
            {trips.length} trip{trips.length === 1 ? "" : "s"} · {sold}/{seats} seats sold{revenue !== null ? ` · ${formatNaira(revenue)} taken` : ""}
          </p>
          <TripRows trips={trips} />
        </>
      ) : (
        <EmptyState title="No trips on this day">
          <Link href={`/operator/trips/new?date=${date}`} className="text-accent hover:underline">
            Add a trip for {formatShortDate(date)}
          </Link>
        </EmptyState>
      )}
    </>
  );
}
