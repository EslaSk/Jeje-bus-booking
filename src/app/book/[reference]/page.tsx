import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HoldTimer } from "@/components/booking/hold-timer";
import { PassengerForm } from "@/components/booking/passenger-form";
import { AlertIcon, ArrowRightIcon, ChevronLeftIcon, TicketIcon } from "@/components/icons";
import { TicketCard } from "@/components/tickets/ticket-card";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { getDeviceBooking, type Booking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { formatNigerianPhone } from "@/lib/passenger";
import { calculateTotal } from "@/lib/pricing";
import { ticketQrSvg } from "@/lib/qr";
import { formatLongDate, formatTime } from "@/lib/time";
import { releaseHold } from "../actions";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

export default function BookingPage(props: PageProps<"/book/[reference]">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton />}>
        <BookingView params={props.params} />
      </Suspense>
    </main>
  );
}

async function BookingView({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: raw } = await params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  const booking = await getDeviceBooking();

  if (!reference || !booking || booking.reference !== reference) return <NotOnThisDevice />;
  if (booking.status === "expired") return <HoldExpired tripId={booking.trip.id} />;
  return <BookingDetails booking={booking} />;
}

async function BookingDetails({ booking }: { booking: Booking }) {
  const { trip } = booking;
  const total = calculateTotal(booking.tickets.length, trip.pricePerSeatNgn);
  const qrCodes = await Promise.all(booking.tickets.map((t) => ticketQrSvg(t.ticketNumber)));
  const detailsSaved = Boolean(booking.passengerName && booking.phone && booking.email);
  const paid = booking.status === "paid";

  return (
    <div className="space-y-6">
      {!paid && (
        <Link href={`/trips/${trip.id}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
          <ChevronLeftIcon className="size-4" />
          Change seats
        </Link>
      )}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">
            Booking reference{" "}
            <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="booking-reference">
              {booking.reference}
            </span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            {paid ? "Your tickets" : "Complete your booking"}
          </h1>
        </div>
        {!paid && booking.expiresAt && <HoldTimer expiresAt={booking.expiresAt} />}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          {!paid && (
            <section className="card p-5 sm:p-6" aria-labelledby="passenger-title">
              <h2 id="passenger-title" className="font-display text-xl font-semibold">
                Passenger details
              </h2>
              <div className="mt-3">
                <PassengerForm
                  initial={{ name: booking.passengerName, phone: booking.phone, email: booking.email }}
                />
              </div>
            </section>
          )}

          <section aria-labelledby="tickets-title" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="tickets-title" className="flex items-center gap-2 font-display text-xl font-semibold">
                <TicketIcon className="size-5 text-accent" />
                {booking.tickets.length === 1 ? "Your ticket" : `Your ${booking.tickets.length} tickets`}
              </h2>
              <p className="hidden text-sm text-mist-400 sm:block">One ticket and QR code per seat</p>
            </div>
            <ol className="space-y-4">
              {booking.tickets.map((ticket, i) => (
                <li key={ticket.ticketNumber} className="motion-safe:animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
                  <TicketCard
                    seatNumber={ticket.seatNumber}
                    ticketNumber={ticket.ticketNumber}
                    qrSvg={qrCodes[i]}
                    passengerName={booking.passengerName}
                    status={booking.status}
                    origin={trip.origin}
                    originTerminal={trip.originTerminal}
                    destination={trip.destination}
                    destinationTerminal={trip.destinationTerminal}
                    departureAt={trip.departureAt}
                    vehicleTypeSlug={trip.vehicleTypeSlug}
                    vehicleTypeName={trip.vehicleTypeName}
                    pricePerSeatNgn={trip.pricePerSeatNgn}
                    index={i + 1}
                    count={booking.tickets.length}
                  />
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside aria-label="Booking summary" className="card p-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold">Trip summary</h2>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 font-display text-xl font-semibold">
            {trip.origin}
            <ArrowRightIcon className="size-4 text-accent" aria-label="to" />
            {trip.destination}
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Departs">
              {formatTime(trip.departureAt)}, {formatLongDate(trip.departureAt)}
            </Row>
            <Row label="From">{trip.originTerminal}</Row>
            <Row label="Vehicle">
              <span className="inline-flex items-center gap-1.5">
                <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-3.5 w-7 text-accent" />
                {trip.vehicleTypeName}
              </span>
            </Row>
            <Row label="Seats">{booking.tickets.map((t) => t.seatNumber).join(", ")}</Row>
            {booking.phone && <Row label="Phone">{formatNigerianPhone(booking.phone)}</Row>}
            {booking.email && <Row label="Email">{booking.email}</Row>}
          </dl>

          <dl className="mt-4 space-y-1.5 border-t border-white/5 pt-4 text-sm">
            <div className="flex justify-between text-mist-400">
              <dt>
                {total.seats} × {formatNaira(total.pricePerSeatNgn)}
              </dt>
              <dd className="tabular-nums">{formatNaira(total.totalNgn)}</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="font-medium">Total</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums" data-testid="booking-total">
                {formatNaira(total.totalNgn)}
              </dd>
            </div>
          </dl>

          {!paid && (
            <>
              <button
                type="button"
                className="btn-primary mt-4 w-full"
                disabled
                title={detailsSaved ? "Payment arrives in the next build step" : "Save passenger details first"}
              >
                Continue to payment
                <ArrowRightIcon className="size-4" />
              </button>
              <p className="mt-2 text-center text-xs text-mist-500">
                {detailsSaved ? "Payment arrives in the next build step." : "Save passenger details to continue."}
              </p>

              <form action={releaseHold} className="mt-4 border-t border-white/5 pt-4 text-center">
                <input type="hidden" name="tripId" value={trip.id} />
                <button type="submit" className="text-sm text-mist-400 underline-offset-4 hover:text-danger hover:underline">
                  Cancel and release seats
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-mist-400">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function HoldExpired({ tripId }: { tripId: string }) {
  return (
    <section className="card mx-auto max-w-xl p-8 text-center" role="alert">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-held/15 text-held">
        <AlertIcon className="size-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-semibold">Time ran out</h1>
      <p className="mt-2 text-mist-300">
        Your seat hold expired. Please select your seats again.
      </p>
      <p className="mt-1 text-sm text-mist-400">We&apos;ve released those seats so other passengers can book them.</p>
      <Link href={`/trips/${tripId}`} className="btn-primary mt-6">
        Select seats again
      </Link>
    </section>
  );
}

function NotOnThisDevice() {
  return (
    <section className="card mx-auto max-w-xl p-8 text-center">
      <h1 className="font-display text-2xl font-semibold">We can&apos;t find this booking here</h1>
      <p className="mt-2 text-mist-300">
        Seat holds are kept on the device that made them, and they end after 10 minutes. Search again to choose your seats.
      </p>
      <Link href="/" className="btn-primary mt-6">
        Find a trip
      </Link>
    </section>
  );
}

function BookingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading your booking…
      </span>
      <div className="skeleton h-4 w-28" />
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="skeleton h-4 w-48" />
          <div className="skeleton h-9 w-72 max-w-full" />
        </div>
        <div className="skeleton hidden h-16 w-44 sm:block" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <div className="skeleton h-72" />
          <div className="skeleton h-52" />
        </div>
        <div className="skeleton h-80" />
      </div>
    </div>
  );
}
