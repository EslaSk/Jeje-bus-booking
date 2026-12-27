import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteTrip } from "@/app/operator/actions";
import { DeleteButton } from "@/components/operator/delete-button";
import { TripSeatPanel } from "@/components/operator/trip-seat-panel";
import { TripUpdateForm } from "@/components/operator/trip-updates-panel";
import { deleteTripUpdate, postTripUpdate } from "@/app/operator/trip-update-actions";
import { TRIP_UPDATE_LABELS, tripStatus } from "@/lib/trip-status";
import { EmptyState, ListSkeleton, Notice, OccupancyBar, PageHeader } from "@/components/operator/ui";
import { formatNaira } from "@/lib/money";
import { requireOperator } from "@/lib/operator/auth";
import {
  getOperatorSeatMap,
  getOperatorTrip,
  getRoute,
  getTripBookings,
  getTripDriver,
  getTripFeedback,
  getTripUpdates,
  type TripBooking,
} from "@/lib/operator/data";
import { formatNigerianPhone } from "@/lib/passenger";
import { formatLongDate, formatShortDate, formatTime, isPast, lagosDateString } from "@/lib/time";
import { CrewLocation } from "@/components/safety/crew-location";

export const metadata: Metadata = { title: "Trip" };

export default function OperatorTripPage(props: PageProps<"/operator/trips/[tripId]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <TripDetail params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

const METHOD: Record<string, string> = { card: "Card", bank_transfer: "Bank transfer" };

async function TripDetail({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tripId } = await params;
  await requireOperator(`/operator/trips/${tripId}`);
  const [trip, seatMap, bookings, driver, updates, feedback, query] = await Promise.all([
    getOperatorTrip(tripId),
    getOperatorSeatMap(tripId),
    getTripBookings(tripId),
    getTripDriver(tripId),
    getTripUpdates(tripId),
    getTripFeedback(tripId),
    searchParams,
  ]);
  if (!trip || !seatMap) notFound();
  const route = await getRoute(trip.routeId);
  const status = tripStatus(trip.departureAt, route?.durationMinutes ?? null, updates);
  await io();
  const departed = isPast(trip.departureAt);
  const day = lagosDateString(new Date(trip.departureAt));
  const paid = bookings.filter((b) => b.status === "paid");
  const held = bookings.filter((b) => b.status === "held");

  return (
    <>
      <PageHeader
        title={`${trip.origin} → ${trip.destination}`}
        description={
          <>
            {formatLongDate(trip.departureAt)} · {formatTime(trip.departureAt)}
            {departed && <span className="ml-2 rounded-full bg-white/8 px-2 py-0.5 text-xs text-mist-300">Departed</span>}
          </>
        }
        back={{ href: `/operator/trips?date=${day}`, label: `Trips on ${formatShortDate(day)}` }}
      />
      {query.saved === "1" && <Notice>Trip saved.</Notice>}

      <section className="card grid grid-cols-2 gap-4 p-5 text-sm sm:grid-cols-3 lg:grid-cols-5" aria-label="Trip summary">
        <div>
          <p className="text-mist-500">Vehicle</p>
          <p className="font-medium">{trip.vehicleName}</p>
          <p className="text-xs text-mist-400">
            {trip.vehicleTypeName} · <span className="font-mono">{trip.plateNumber}</span>
          </p>
        </div>
        <div>
          <p className="text-mist-500">Driver</p>
          <p className="font-medium" data-testid="trip-driver">{driver ? driver.fullName : "Not assigned"}</p>
          {driver && <p className="text-xs text-mist-400">{driver.yearsDriving} years driving</p>}
        </div>
        <div>
          <p className="text-mist-500">Price per seat</p>
          <p className="font-display text-xl font-semibold tabular-nums">{formatNaira(trip.pricePerSeatNgn)}</p>
        </div>
        <div>
          <p className="text-mist-500">{trip.revenueNgn !== null ? "Revenue" : "Bookings"}</p>
          <p className="font-display text-xl font-semibold tabular-nums">
            {trip.revenueNgn !== null ? formatNaira(trip.revenueNgn) : trip.paidBookings}
          </p>
          <p className="text-xs text-mist-400">
            {trip.paidBookings} paid booking{trip.paidBookings === 1 ? "" : "s"}
          </p>
        </div>
        <div>
          <p className="mb-1 text-mist-500">Seats</p>
          <OccupancyBar sold={trip.seatsSold} held={trip.seatsHeld} capacity={trip.seatCount} />
        </div>
        <div className="col-span-2 flex flex-wrap gap-3 border-t border-white/5 pt-4 sm:col-span-4">
          <Link href={`/operator/trips/${trip.tripId}/edit`} className="btn-ghost px-3 py-2 text-sm">
            Edit trip
          </Link>
          <Link href={`/trips/${trip.tripId}`} className="btn-ghost px-3 py-2 text-sm">
            View as passenger
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="updates-title" className="card space-y-4 p-5">
          <div className="space-y-2 rounded-2xl border border-white/10 p-3">
            <p className="text-sm font-medium">Crew phone</p>
            <p className="text-xs text-mist-400">On the bus, open this page on the crew&apos;s phone and share its location. Passengers and the people they share with see where the bus is.</p>
            <CrewLocation tripId={tripId} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="updates-title" className="font-display text-lg font-semibold">
              Trip status
            </h2>
            <p className="text-sm">
              <span className="font-semibold" data-testid="operator-trip-status">
                {status.label}
              </span>
              {status.expectedArrivalAt && <span className="text-mist-400"> · arrives about {formatTime(status.expectedArrivalAt)}</span>}
            </p>
          </div>
          <TripUpdateForm action={postTripUpdate.bind(null, trip.tripId)} />
          {updates.length > 0 && (
            <ol className="space-y-2 border-t border-white/5 pt-3 text-sm" aria-label="Posted updates">
              {updates.map((u) => (
                <li key={u.id} className="flex items-start justify-between gap-3">
                  <div>
                    <p>
                      <span className="font-medium">
                        {u.kind === "delayed" ? `Delayed ${u.delayMinutes} min` : TRIP_UPDATE_LABELS[u.kind]}
                      </span>
                      {u.message && <span className="text-mist-300"> · {u.message}</span>}
                    </p>
                    <p className="text-xs text-mist-500">
                      {formatTime(u.createdAt)}
                      {u.emailedAt && " · emailed to passengers"}
                    </p>
                  </div>
                  <form action={deleteTripUpdate.bind(null, trip.tripId, u.id)}>
                    <button type="submit" className="text-xs text-mist-500 hover:text-danger" aria-label={`Remove update posted at ${formatTime(u.createdAt)}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="feedback-title" className="card space-y-3 p-5">
          <h2 id="feedback-title" className="font-display text-lg font-semibold">
            Feedback and waitlist
          </h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-mist-500">Rating</dt>
              <dd className="font-display text-xl font-semibold" data-testid="trip-rating">
                {feedback.average === null ? "No ratings" : `${feedback.average.toFixed(1)} ★`}
              </dd>
              {feedback.count > 0 && <dd className="text-xs text-mist-400">{feedback.count} rating{feedback.count === 1 ? "" : "s"}</dd>}
            </div>
            <div>
              <dt className="text-mist-500">Waiting for seats</dt>
              <dd className="font-display text-xl font-semibold">{feedback.waiting}</dd>
              <dd className="text-xs text-mist-400">emailed when seats free up</dd>
            </div>
          </dl>
          {feedback.comments.length > 0 && (
            <ul className="space-y-2 border-t border-white/5 pt-3 text-sm">
              {feedback.comments.map((c) => (
                <li key={c.createdAt}>
                  <span className="text-held">{"★".repeat(c.stars)}</span> <span className="text-mist-200">{c.comment}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="seat-status" className="space-y-3">
        <h2 id="seat-status" className="font-display text-lg font-semibold">
          Seat status
        </h2>
        <TripSeatPanel
          layout={seatMap.layout}
          hasToilet={seatMap.hasToilet}
          occupied={seatMap.occupied}
          bookings={bookings}
          vehicleName={trip.vehicleTypeName}
          formattedPrice={formatNaira(trip.pricePerSeatNgn)}
        />
      </section>

      <section aria-labelledby="passengers" className="space-y-3">
        <h2 id="passengers" className="font-display text-lg font-semibold">
          Passengers{" "}
          <span className="text-sm font-normal text-mist-400">
            ({paid.length} paid{held.length > 0 ? `, ${held.length} holding` : ""})
          </span>
        </h2>
        {bookings.length ? (
          <ul className="space-y-2.5" aria-label="Bookings on this trip">
            {bookings.map((b) => (
              <BookingRow key={b.bookingId} booking={b} />
            ))}
          </ul>
        ) : (
          <EmptyState title="No bookings yet">Paid bookings and live holds show up here.</EmptyState>
        )}
      </section>

      <section aria-labelledby="danger" className="card space-y-3 border-danger/20 p-5">
        <h2 id="danger" className="font-display text-base font-semibold">
          Delete trip
        </h2>
        <DeleteButton
          action={deleteTrip.bind(null, trip.tripId)}
          label="Delete trip"
          warning="The trip disappears from search."
          blockedReason={
            bookings.length
              ? "This trip has bookings, so it can't be deleted. You can still change its time, vehicle, or price."
              : undefined
          }
        />
      </section>
    </>
  );
}

function BookingRow({ booking: b }: { booking: TripBooking }) {
  const seats = b.tickets.map((t) => t.seatNumber).join(", ");
  return (
    <li className="card grid gap-x-4 gap-y-1 p-4 text-sm sm:grid-cols-[8rem_minmax(0,1.3fr)_minmax(0,1fr)_9rem]">
      <div>
        <p className="font-mono font-medium">{b.referenceCode}</p>
        <p className={b.status === "paid" ? "text-xs text-accent" : "text-xs text-held"}>
          {b.status === "paid" ? "Paid" : `Held until ${b.expiresAt ? formatTime(b.expiresAt) : "–"}`}
        </p>
      </div>
      <div className="min-w-0">
        <p className="truncate font-medium">{b.passengerName ?? <span className="text-mist-500">Details not entered</span>}</p>
        <p className="truncate text-xs text-mist-400">
          {b.phone ? formatNigerianPhone(b.phone) : ""}
          {b.phone && b.email ? " · " : ""}
          {b.email ?? ""}
        </p>
      </div>
      <p className="text-mist-300">
        <span className="text-mist-500">Seat{b.tickets.length === 1 ? "" : "s"} </span>
        {seats}
      </p>
      <p className="tabular-nums sm:text-right">
        {b.amountPaidNgn != null ? formatNaira(b.amountPaidNgn) : "–"}
        {b.paymentMethod && <span className="block text-xs text-mist-500">{METHOD[b.paymentMethod] ?? b.paymentMethod}</span>}
      </p>
    </li>
  );
}
