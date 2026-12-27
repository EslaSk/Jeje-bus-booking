import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightIcon, ChevronLeftIcon } from "@/components/icons";
import { SeatPicker } from "@/components/seat-map/seat-picker";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { formatNaira } from "@/lib/money";
import { searchHref } from "@/lib/search";
import { formatLongDate, formatTime, isPast, lagosDateString } from "@/lib/time";
import { getBooking, readHoldCookie } from "@/lib/bookings";
import { getSeatMap, getTrip } from "@/lib/trips";
import { getPassengerSession } from "@/lib/auth/passenger";
import { parseSeatsParam } from "@/lib/auth/paths";

export const metadata: Metadata = { title: "Choose your seats" };

export default function TripPage(props: PageProps<"/trips/[tripId]">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<TripSkeleton />}>
        <TripOverview params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function TripOverview({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tripId } = await params;
  const initialSeats = parseSeatsParam((await searchParams).seats);
  const holdId = await readHoldCookie();
  const [trip, seatMap, session] = await Promise.all([getTrip(tripId), getSeatMap(tripId, holdId), getPassengerSession()]);
  if (!trip || !seatMap) notFound();
  // Coming back from the booking page: start from the seats already held on this device.
  const ownHold = holdId && seatMap.ownSeats.length > 0 ? await getBooking(holdId) : null;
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
        {!departed && trip.seatsLeft < 6 && (
          <p className="mt-4 text-sm text-mist-400">
            {trip.seatsLeft === 0 ? "Sold out. " : "Need more seats than are left? "}
            <Link href={`/trips/${trip.tripId}/waitlist`} className="text-accent underline-offset-4 hover:underline">
              Join the waitlist
            </Link>{" "}
            and we&apos;ll email you when seats free up.
          </p>
        )}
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
        <SeatPicker
          // Start fresh whenever this device's hold changes (made, replaced, cancelled, or expired), or after signing in
          key={ownHold?.status === "held" ? ownHold.reference : `no-hold:${initialSeats.join(",")}:${session.status}`}
          layout={seatMap.layout}
          hasToilet={seatMap.hasToilet}
          occupied={seatMap.occupied}
          ownHold={ownHold?.status === "held" ? { reference: ownHold.reference, seats: seatMap.ownSeats } : null}
          tripId={trip.tripId}
          pricePerSeatNgn={trip.pricePerSeatNgn}
          vehicleName={trip.vehicleTypeName}
          initialSeats={initialSeats}
          signedIn={session.status !== "signed-out"}
        />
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
      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        <div className="skeleton h-[32rem]" />
        <div className="skeleton h-56" />
      </div>
    </div>
  );
}
