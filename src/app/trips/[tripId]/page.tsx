import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightIcon, ChevronLeftIcon, SeatIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { formatNaira } from "@/lib/money";
import { searchHref } from "@/lib/search";
import { formatLongDate, formatTime, isPast, lagosDateString } from "@/lib/time";
import { getTrip } from "@/lib/trips";

export const metadata: Metadata = { title: "Choose your seats" };

export default function TripPage(props: PageProps<"/trips/[tripId]">) {
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<TripSkeleton />}>
        <TripOverview params={props.params} />
      </Suspense>
    </main>
  );
}

async function TripOverview({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const trip = await getTrip(tripId);
  if (!trip) notFound();
  await io(); // departure check uses the current time

  const departed = isPast(trip.departureAt);
  const backHref = searchHref({
    from: trip.origin,
    to: trip.destination,
    date: departed ? lagosDateString() : lagosDateString(new Date(trip.departureAt)),
  });

  return (
    <div className="space-y-6">
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" />
        Back to results
      </Link>

      <section className="card p-5 sm:p-6" aria-labelledby="trip-title">
        <p className="text-sm text-mist-400">{formatLongDate(trip.departureAt)}</p>
        <h1 id="trip-title" className="mt-1 flex flex-wrap items-center gap-x-3 font-display text-3xl font-semibold tracking-tight">
          {trip.origin}
          <ArrowRightIcon className="size-6 text-accent" aria-label="to" />
          {trip.destination}
        </h1>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <Fact label="Departs">
            <span className="font-display text-xl font-semibold tabular-nums">{formatTime(trip.departureAt)}</span>
            <span className="block text-mist-400">{trip.originTerminal}</span>
          </Fact>
          <Fact label="Vehicle">
            <span className="flex items-center gap-2 font-medium">
              <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-4 w-8 text-accent" />
              {trip.vehicleTypeName}
            </span>
          </Fact>
          <Fact label="Price">
            <span className="font-display text-xl font-semibold tabular-nums">{formatNaira(trip.pricePerSeatNgn)}</span>
            <span className="block text-mist-400">per seat</span>
          </Fact>
          <Fact label="Seats left">
            <span className="font-display text-xl font-semibold tabular-nums">{trip.seatsLeft}</span>
            <span className="block text-mist-400">of {trip.seatCount}</span>
          </Fact>
        </dl>
      </section>

      {departed ? (
        <section className="card p-8 text-center">
          <h2 className="font-display text-xl font-semibold">This trip has already left</h2>
          <p className="mt-2 text-mist-300">Search again to find a later departure.</p>
          <Link href={backHref} className="btn-primary mt-5">
            See upcoming trips
          </Link>
        </section>
      ) : (
        <section className="card grid place-items-center gap-3 border-dashed p-10 text-center" aria-labelledby="seats-title">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent">
            <SeatIcon className="size-6" />
          </span>
          <h2 id="seats-title" className="font-display text-xl font-semibold">
            Seat map coming in the next build step
          </h2>
          <p className="max-w-md text-mist-300">
            You&apos;ll pick seats on a top-down map of the {trip.vehicleTypeName.toLowerCase()} here.
          </p>
        </section>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-wider text-mist-500 uppercase">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function TripSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading trip…
      </span>
      <div className="skeleton h-4 w-28" />
      <div className="card space-y-4 p-6">
        <div className="skeleton h-4 w-48" />
        <div className="skeleton h-9 w-72 max-w-full" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      </div>
      <div className="skeleton h-64" />
    </div>
  );
}
