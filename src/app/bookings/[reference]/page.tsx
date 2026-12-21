import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { PrintButton } from "@/components/booking/print-button";
import { TripSummary } from "@/components/booking/trip-summary";
import { CheckIcon } from "@/components/icons";
import { TicketList } from "@/components/tickets/ticket-list";
import { getAccessibleBooking, type Booking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { formatLongDate, formatTime } from "@/lib/time";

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
  // Still a hold on this device: carry on with the booking.
  if (booking.status !== "paid") redirect(`/book/${reference}`);

  return <Confirmation booking={booking} />;
}

const METHOD_LABEL = { card: "Card", bank_transfer: "Bank transfer" } as const;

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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <TicketList booking={booking} />

        <TripSummary booking={booking} title="Booking summary">
          <dl className="mt-4 space-y-2 border-t border-white/5 pt-4 text-sm">
            {booking.paymentMethod && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Paid by</dt>
                <dd>{METHOD_LABEL[booking.paymentMethod]} (demo)</dd>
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
          <div className="no-print mt-4 border-t border-white/5 pt-4">
            <PrintButton />
          </div>
        </TripSummary>
      </div>
    </div>
  );
}
