import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { LiveTripCard } from "@/components/safety/live-trip-card";
import { getSharedTrip } from "@/lib/safety/data";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Follow a trip", robots: { index: false, follow: false } };

export default function SharedTripPage(props: PageProps<"/share/[token]">) {
  return (
    <main id="main" className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<div className="skeleton h-72" />}>
        <Shared params={props.params} />
      </Suspense>
    </main>
  );
}

async function Shared({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await io(); // live
  const trip = await getSharedTrip(token);
  if (!trip) {
    return (
      <div className="card p-6 text-center" data-testid="share-gone">
        <h1 className="font-display text-xl font-semibold">This link isn&apos;t working any more</h1>
        <p className="mt-2 text-sm text-mist-400">The traveller may have stopped sharing, or the trip ended more than 6 hours ago.</p>
      </div>
    );
  }
  return (
    <>
      <header className="space-y-1">
        <p className="text-sm text-mist-400">Shared with you by {trip.passengerFirstName}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight" data-testid="share-title">
          {trip.origin} → {trip.destination}
        </h1>
        <p className="text-sm text-mist-400">
          {formatLongDate(trip.departureAt)}, {formatTime(trip.departureAt)} from {trip.originTerminal} to {trip.destinationTerminal}
        </p>
      </header>
      <LiveTripCard trip={trip} now={new Date()} title={`Where ${trip.passengerFirstName}'s bus is`} />
      <section className="card space-y-2 p-5 text-sm" aria-labelledby="worried-title">
        <h2 id="worried-title" className="font-semibold">
          Worried?
        </h2>
        <p className="text-mist-300">
          In an emergency, call{" "}
          <a href="tel:112" className="font-semibold text-danger underline-offset-4 hover:underline">
            112
          </a>
          . For road crashes you can also call FRSC on{" "}
          <a href="tel:122" className="underline-offset-4 hover:underline">
            122
          </a>
          . Give them the plate shown above.
        </p>
        {trip.expiresAt && <p className="text-xs text-mist-500">This link stops working at {formatTime(trip.expiresAt)} on {formatLongDate(trip.expiresAt)}.</p>}
      </section>
    </>
  );
}
