import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { joinWaitlist, leaveWaitlist } from "@/app/account/trip-actions";
import { WaitlistForm } from "@/components/booking/waitlist-form";
import { ChevronLeftIcon } from "@/components/icons";
import { getPassengerSession } from "@/lib/auth/passenger";
import { SIGN_IN, withNext } from "@/lib/auth/paths";
import { myWaitlist } from "@/lib/bookings";
import { formatLongDate, formatTime, isPast } from "@/lib/time";
import { getTrip } from "@/lib/trips";

export const metadata: Metadata = { title: "Waitlist", robots: { index: false } };

export default function WaitlistPage(props: PageProps<"/trips/[tripId]/waitlist">) {
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<div className="skeleton h-72" />}>
        <Waitlist params={props.params} />
      </Suspense>
    </main>
  );
}

async function Waitlist({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const [trip, session] = await Promise.all([getTrip(tripId), getPassengerSession()]);
  if (!trip) notFound();
  await io();
  const here = `/trips/${trip.tripId}/waitlist`;
  const mine = session.status === "passenger" ? (await myWaitlist()).find((w) => w.tripId === trip.tripId) : undefined;

  return (
    <div className="space-y-6">
      <Link href={`/trips/${trip.tripId}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" />
        Back to the trip
      </Link>
      <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="waitlist-title">
        <div>
          <p className="text-sm text-mist-400">
            {formatLongDate(trip.departureAt)} · {formatTime(trip.departureAt)} · {trip.vehicleTypeName}
          </p>
          <h1 id="waitlist-title" className="mt-1 font-display text-2xl font-semibold tracking-tight">
            {trip.origin} → {trip.destination}: waitlist
          </h1>
          <p className="mt-2 text-sm text-mist-300">
            {trip.seatsLeft === 0 ? "This trip is sold out." : `Only ${trip.seatsLeft} ${trip.seatsLeft === 1 ? "seat is" : "seats are"} left.`}{" "}
            Seats come back when someone cancels or a hold runs out. Join the waitlist and we&apos;ll email you when enough seats are free. It&apos;s
            first come, first served: the waitlist doesn&apos;t hold seats.
          </p>
        </div>

        {isPast(trip.departureAt) ? (
          <p className="text-sm text-mist-400">This trip has left.</p>
        ) : session.status === "signed-out" ? (
          <Link href={withNext(SIGN_IN, here)} className="btn-primary">
            Sign in to join the waitlist
          </Link>
        ) : session.status === "no-profile" ? (
          <Link href={withNext("/account/profile", here)} className="btn-primary">
            Finish your profile to join
          </Link>
        ) : (
          <div className="space-y-3">
            {mine && (
              <p className="text-sm text-mist-200" data-testid="waitlist-status">
                You&apos;re waiting for {mine.seats} {mine.seats === 1 ? "seat" : "seats"}.
                {mine.notifiedAt && " Seats came free and we emailed you: book them on the trip page before someone else does."}
              </p>
            )}
            <WaitlistForm action={joinWaitlist.bind(null, trip.tripId)} current={mine?.seats ?? null} />
            {mine && (
              <form action={leaveWaitlist.bind(null, trip.tripId)}>
                <button type="submit" className="text-sm text-mist-400 underline-offset-4 hover:text-accent hover:underline">
                  Leave the waitlist
                </button>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
