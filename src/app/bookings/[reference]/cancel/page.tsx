import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CancelBookingForm } from "@/components/account/account-forms";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { ChevronLeftIcon } from "@/components/icons";
import { requirePassenger } from "@/lib/auth/passenger";
import { getAccessibleBooking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { quoteRefund, REFUND_TIERS } from "@/lib/refunds";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Cancel booking", robots: { index: false } };

export default function CancelPage(props: PageProps<"/bookings/[reference]/cancel">) {
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton label="Loading your booking…" />}>
        <CancelView params={props.params} />
      </Suspense>
    </main>
  );
}

async function CancelView({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: raw } = await params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  if (!reference) redirect("/account");
  const profile = await requirePassenger(`/bookings/${reference}/cancel`);

  const booking = await getAccessibleBooking(reference);
  if (!booking || booking.passengerId !== profile.userId) {
    return (
      <section className="card space-y-3 p-6">
        <h1 className="font-display text-2xl font-semibold">You can&apos;t cancel this booking</h1>
        <p className="text-mist-300">Only the account that made a booking can cancel it.</p>
        <Link href="/account" className="btn-ghost px-4 py-2 text-sm">
          Back to my account
        </Link>
      </section>
    );
  }
  if (booking.status !== "paid") redirect(`/bookings/${reference}`);

  await io(); // the refund depends on how long is left before departure
  const quote = quoteRefund({ paidNgn: booking.amountPaidNgn ?? 0, departureAt: booking.trip.departureAt });

  return (
    <div className="space-y-6">
      <Link href={`/bookings/${reference}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" />
        Back to tickets
      </Link>
      <section className="card space-y-5 p-6 sm:p-8" aria-labelledby="cancel-title">
        <div>
          <p className="text-sm text-mist-400">
            <span className="font-mono">{booking.reference}</span> · {booking.tickets.length}{" "}
            {booking.tickets.length === 1 ? "seat" : "seats"} ({booking.tickets.map((t) => t.seatNumber).join(", ")})
          </p>
          <h1 id="cancel-title" className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Cancel {booking.trip.origin} to {booking.trip.destination}?
          </h1>
          <p className="mt-1 text-mist-300">
            {formatTime(booking.trip.departureAt)} on {formatLongDate(booking.trip.departureAt)}
          </p>
        </div>

        {quote.cancellable ? (
          <>
            <dl className="space-y-2 rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">You paid</dt>
                <dd className="tabular-nums">{formatNaira(quote.paidNgn)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Cancellation fee ({100 - quote.percent}%)</dt>
                <dd className="tabular-nums">{formatNaira(quote.feeNgn)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-white/5 pt-2">
                <dt className="font-medium">Refund ({quote.percent}%)</dt>
                <dd className="font-display text-2xl font-semibold text-accent tabular-nums" data-testid="refund-quote">
                  {formatNaira(quote.refundNgn)}
                </dd>
              </div>
            </dl>
            <CancelBookingForm reference={booking.reference} refundLabel={formatNaira(quote.refundNgn)} />
            <p className="text-xs text-mist-500">
              Demo mode: no real money moves. Your seats go back on sale straight away, and this can&apos;t be undone.
            </p>
          </>
        ) : (
          <p className="rounded-2xl border border-held/40 bg-held/10 p-4 text-sm text-held">
            This bus has already left, so the booking can&apos;t be cancelled or refunded.
          </p>
        )}

        <div>
          <h2 className="text-sm font-medium text-mist-200">Refund policy</h2>
          <ul className="mt-2 space-y-1 text-sm text-mist-400">
            {REFUND_TIERS.map((t) => (
              <li key={t.tier} className={quote.cancellable && quote.tier === t.tier ? "font-medium text-mist-100" : ""}>
                {t.label}: {t.percent}% back
              </li>
            ))}
            <li>After departure (missed bus): no refund</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
