import { PAYMENT_METHOD_LABELS } from "@/lib/payments/types";
import { slipHref } from "@/lib/tickets/slip-pdf";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { PrintButton } from "@/components/booking/print-button";
import { TripSummary } from "@/components/booking/trip-summary";
import { CheckIcon } from "@/components/icons";
import { ContactOptions } from "@/components/support/contact-options";
import { RatingForm } from "@/components/tickets/rating-form";
import { TicketList } from "@/components/tickets/ticket-list";
import { TripStatusCard } from "@/components/tickets/trip-status-card";
import { SafetySection } from "@/components/safety/safety-section";
import { WorkTrip } from "@/components/business/work-trip";
import { rateTrip } from "@/app/account/trip-actions";
import { canRate } from "@/lib/trip-status";
import { getAccessibleBooking, type Booking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { formatLongDate, formatTime, isPast } from "@/lib/time";
import { io } from "next/cache";
import { getPassengerSession } from "@/lib/auth/passenger";
import { getMyReviewVisibility } from "@/lib/reviews/data";
import { reviewerName } from "@/lib/reviews/reviews";

export const metadata: Metadata = { title: "Your tickets", robots: { index: false } };

export default function ConfirmationPage(props: PageProps<"/bookings/[reference]">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton label="Loading your tickets…" />}>
        <ConfirmationView params={props.params} />
      </Suspense>
    </main>
  );
}

async function ConfirmationView({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: raw } = await params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  if (!reference) redirect("/bookings");

  const booking = await getAccessibleBooking(reference);
  // Not paid here and not looked up yet: ask for the email or phone first.
  if (!booking) redirect(`/bookings?reference=${reference}`);
  if (booking.status === "cancelled") return <Cancelled booking={booking} />;
  // Still a hold on this device: carry on with the booking.
  if (booking.status !== "paid") redirect(`/book/${reference}`);
  await io(); // whether it can still be cancelled depends on the time

  return <Confirmation booking={booking} />;
}


function Confirmation({ booking }: { booking: Booking }) {
  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden p-6 sm:p-8" aria-labelledby="confirmed-title">
        <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-accent/10 blur-3xl" aria-hidden="true" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent/15 text-accent shadow-glow-sm">
              <CheckIcon className="size-6" />
            </span>
            <div>
              <h1 id="confirmed-title" className="font-display text-3xl font-semibold tracking-tight">
                You&apos;re booked
              </h1>
              <p className="mt-1 text-mist-300">
                {booking.trip.origin} to {booking.trip.destination}, {formatTime(booking.trip.departureAt)} on{" "}
                {formatLongDate(booking.trip.departureAt)}
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ink-900/60 px-5 py-3 sm:text-right">
            <p className="text-xs tracking-wider text-mist-400 uppercase">Booking reference</p>
            <p className="font-mono text-2xl font-semibold tracking-wider text-accent" data-testid="booking-reference">
              {booking.reference}
            </p>
          </div>
        </div>
        <p className="mt-5 text-sm text-mist-400">
          Show the QR code on each ticket at {booking.trip.originTerminal}. To open this booking on another device, use{" "}
          <Link href="/bookings" className="text-accent underline-offset-4 hover:underline">
            Find my booking
          </Link>{" "}
          with your reference and the email or phone you used.
        </p>
      </section>

      <TripStatusCard booking={booking} />

      <Suspense fallback={null}>
        <SafetySection booking={booking} />
      </Suspense>

      {booking.passengerId && (
        <Suspense fallback={null}>
          <WorkTrip code={booking.reference} />
        </Suspense>
      )}

      {booking.passengerId && canRate(booking.trip.departureAt, booking.trip.durationMinutes, new Date()) && (
        <section aria-labelledby="rate-title" className="no-print card space-y-3 p-5 sm:p-6">
          <h2 id="rate-title" className="font-display text-lg font-semibold">
            {booking.rating ? "Your rating" : "Rate your trip"}
          </h2>
          <Suspense fallback={null}>
            <RatingSection booking={booking} />
          </Suspense>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <TicketList booking={booking} />

        <TripSummary booking={booking} title="Booking summary">
          <dl className="mt-4 space-y-2 border-t border-white/5 pt-4 text-sm">
            {booking.paymentMethod && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Paid by</dt>
                <dd>{PAYMENT_METHOD_LABELS[booking.paymentMethod]} (demo)</dd>
              </div>
            )}
            {booking.paidAt && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Paid at</dt>
                <dd className="text-right">
                  {formatTime(booking.paidAt)}, {formatLongDate(booking.paidAt)}
                </dd>
              </div>
            )}
            {booking.paymentReference && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Payment ref</dt>
                <dd className="font-mono text-xs">{booking.paymentReference}</dd>
              </div>
            )}
            {booking.amountPaidNgn && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Amount</dt>
                <dd className="tabular-nums">{formatNaira(booking.amountPaidNgn)}</dd>
              </div>
            )}
          </dl>
          <div className="no-print mt-4 space-y-3 border-t border-white/5 pt-4">
            <a href={slipHref(booking.reference)} download className="btn-primary w-full text-sm" data-testid="slips-download">
              Download boarding passes (PDF)
            </a>
            <PrintButton />
            {booking.passengerId && !isPast(booking.trip.departureAt) && (
              <Link href={`/bookings/${booking.reference}/cancel`} className="btn-ghost w-full text-sm">
                Cancel booking
              </Link>
            )}
            <p className="text-xs text-mist-500">
              Refunds: 100% if you cancel 24 hours or more before departure, 80% up to 2 hours before, 50% after that. No
              refund once the bus has left.
            </p>
          </div>
        </TripSummary>
      </div>

      <section aria-labelledby="help-title" className="no-print card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="help-title" className="font-display text-lg font-semibold">
              Need help with this trip?
            </h2>
            <p className="text-sm text-mist-400">Quote {booking.reference} so we can find your booking quickly.</p>
          </div>
          {booking.passengerId && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/account/messages/new?topic=booking&booking=${booking.reference}`} className="btn-ghost px-4 py-2 text-sm">
                Message us
              </Link>
              <Link href={`/account/messages/new?topic=lost_item&booking=${booking.reference}`} className="btn-ghost px-4 py-2 text-sm">
                Report lost property
              </Link>
            </div>
          )}
        </div>
        <ContactOptions compact whatsappText={`Hello Jeje, I need help with booking ${booking.reference}.`} />
      </section>
    </div>
  );
}

function Cancelled({ booking }: { booking: Booking }) {
  return (
    <section className="card mx-auto max-w-2xl space-y-4 p-6 sm:p-8" aria-labelledby="cancelled-title">
      <p className="text-xs font-medium tracking-[0.2em] text-danger uppercase">Cancelled</p>
      <h1 id="cancelled-title" className="font-display text-3xl font-semibold tracking-tight">
        This booking is cancelled
      </h1>
      <p className="text-mist-300">
        {booking.trip.origin} to {booking.trip.destination}, {formatTime(booking.trip.departureAt)} on {formatLongDate(booking.trip.departureAt)}.
        {booking.cancelledSeats.length > 0 && ` Seats ${booking.cancelledSeats.join(", ")} have been released.`}
      </p>
      <dl className="space-y-2 rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-mist-400">Reference</dt>
          <dd className="font-mono" data-testid="booking-reference">{booking.reference}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mist-400">Paid</dt>
          <dd className="tabular-nums">{formatNaira(booking.amountPaidNgn ?? 0)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-mist-400">Refunded (demo)</dt>
          <dd className="font-semibold text-accent tabular-nums" data-testid="refund-amount">{formatNaira(booking.refundNgn ?? 0)}</dd>
        </div>
        {booking.cancelledAt && (
          <div className="flex justify-between gap-4">
            <dt className="text-mist-400">Cancelled at</dt>
            <dd className="text-right">{formatTime(booking.cancelledAt)}, {formatLongDate(booking.cancelledAt)}</dd>
          </div>
        )}
      </dl>
      <p className="text-sm text-mist-400">
        Demo mode: no real money moves. A real refund would go back to the card or account you paid with.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/account" className="btn-primary px-4 py-2 text-sm">
          My trips
        </Link>
        <Link href="/" className="btn-ghost px-4 py-2 text-sm">
          Find another trip
        </Link>
      </div>
    </section>
  );
}

async function RatingSection({ booking }: { booking: Booking }) {
  const [session, visibility] = await Promise.all([getPassengerSession(), booking.rating ? getMyReviewVisibility(booking.bookingId) : Promise.resolve(null)]);
  const signedAs = reviewerName(session.status === "passenger" ? session.profile.fullName : booking.passengerName);
  return <RatingForm action={rateTrip.bind(null, booking.reference)} initial={booking.rating} signedAs={signedAs} visibility={visibility} />;
}
