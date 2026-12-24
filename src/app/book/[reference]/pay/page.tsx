import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton, HoldExpired, NotOnThisDevice } from "@/components/booking/booking-states";
import { HoldTimer } from "@/components/booking/hold-timer";
import { TripSummary } from "@/components/booking/trip-summary";
import { Checkout } from "@/components/checkout/checkout";
import { DemoBanner } from "@/components/checkout/demo-banner";
import { PaymentSuccess } from "@/components/checkout/payment-success";
import { ChevronLeftIcon } from "@/components/icons";
import { getAccessibleBooking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { demoTransferAccount } from "@/lib/payments/demo-account";
import { quoteBooking } from "@/lib/booking-quote";
import { PromoCodeForm } from "@/components/checkout/promo-code-form";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

export default function PaymentPage(props: PageProps<"/book/[reference]/pay">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <DemoBanner />
      <Suspense fallback={<BookingSkeleton label="Loading payment…" />}>
        <PaymentView params={props.params} />
      </Suspense>
    </main>
  );
}

async function PaymentView({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: raw } = await params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  const booking = reference ? await getAccessibleBooking(reference) : null;

  if (!reference || !booking) return <NotOnThisDevice reference={reference ?? undefined} />;
  // Re-rendered by the server right after payment (cookies changed): show the success step.
  if (booking.status === "paid") {
    return (
      <div className="mx-auto max-w-xl">
        <PaymentSuccess reference={booking.reference} seats={booking.tickets} />
      </div>
    );
  }
  if (booking.status === "expired") return <HoldExpired tripId={booking.trip.id} />;
  if (booking.status === "cancelled") redirect(`/bookings/${booking.reference}`);
  if (!booking.passengerName || !booking.phone || !booking.email) redirect(`/book/${booking.reference}`);

  const quote = await quoteBooking(booking);
  const amountNgn = quote.price.totalNgn;

  return (
    <div className="space-y-6">
      <Link href={`/book/${booking.reference}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" />
        Back to passenger details
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">
            Booking reference{" "}
            <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="booking-reference">
              {booking.reference}
            </span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Payment</h1>
        </div>
        {booking.expiresAt && <HoldTimer expiresAt={booking.expiresAt} />}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <Checkout
          reference={booking.reference}
          amountNgn={amountNgn}
          email={booking.email}
          tripId={booking.trip.id}
          seats={booking.tickets}
          transferAccount={demoTransferAccount(booking.reference)}
        />
        <TripSummary booking={booking} title="Booking summary" price={quote.price}>
          <div className="mt-4 space-y-3 border-t border-white/5 pt-4">
            {quote.loyalty && (
              <p className="text-xs text-mist-400" data-testid="loyalty-note">
                {quote.loyalty.percent > 0
                  ? `${quote.loyalty.name} member: ${quote.loyalty.percent}% loyalty discount applied.`
                  : `Loyalty: ${quote.loyalty.next?.tripsNeeded ?? 0} more trip${quote.loyalty.next?.tripsNeeded === 1 ? "" : "s"} to unlock 10% off.`}
              </p>
            )}
            {quote.upgradeApplied && (
              <p className="text-xs text-accent">Your refer-a-friend upgrade is used: one seat at the minibus fare.</p>
            )}
            <PromoCodeForm reference={booking.reference} applied={quote.promo ? { code: quote.promo.code, percent: quote.promo.percent } : null} />
          </div>
        </TripSummary>
      </div>
    </div>
  );
}
