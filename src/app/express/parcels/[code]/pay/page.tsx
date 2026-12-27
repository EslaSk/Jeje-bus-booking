import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { HoldTimer } from "@/components/booking/hold-timer";
import { Checkout } from "@/components/checkout/checkout";
import { DemoBanner } from "@/components/checkout/demo-banner";
import { completeParcelPayment } from "@/app/express/actions";
import { requirePassenger } from "@/lib/auth/passenger";
import { normalizeParcelCode } from "@/lib/codes";
import { getParcel } from "@/lib/express/data";
import { formatNaira } from "@/lib/money";
import { demoTransferAccount } from "@/lib/payments/demo-account";
import { PARCEL_BANDS } from "@/lib/pricing";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Pay for your parcel", robots: { index: false } };

export default function ParcelPayPage(props: PageProps<"/express/parcels/[code]/pay">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <DemoBanner />
      <Suspense fallback={<BookingSkeleton label="Loading payment…" />}>
        <PayView params={props.params} />
      </Suspense>
    </main>
  );
}

async function PayView({ params }: { params: Promise<{ code: string }> }) {
  await io(); // expiry and sign-in checks depend on the current time
  const code = normalizeParcelCode(decodeURIComponent((await params).code));
  if (!code) notFound();
  const profile = await requirePassenger(`/express/parcels/${code}/pay`);
  const parcel = await getParcel(code);
  if (!parcel) notFound();
  if (parcel.status !== "pending" && parcel.status !== "expired") redirect(`/express/parcels/${code}`);
  if (parcel.status === "expired") {
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-xl font-semibold">This parcel booking expired</h1>
        <p className="mt-2 text-sm text-mist-400">Unpaid parcels are held for 30 minutes. No payment was taken.</p>
        <Link href="/express" className="btn-primary mt-5">
          Book it again
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">
            Parcel code{" "}
            <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="parcel-code">
              {parcel.code}
            </span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Pay for your parcel</h1>
        </div>
        {parcel.expiresAt && <HoldTimer expiresAt={parcel.expiresAt} label="Parcel space held for you" placeholder="30:00" maxMs={30 * 60_000} />}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <Checkout
          reference={parcel.code}
          amountNgn={parcel.priceNgn}
          email={profile.email}
          tripId={parcel.trip.id}
          seats={[]}
          transferAccount={demoTransferAccount(parcel.code)}
          purchase={{
            complete: completeParcelPayment,
            successHref: `/express/parcels/${parcel.code}`,
            successItems: [{ label: `${parcel.trip.origin} → ${parcel.trip.destination}`, code: parcel.code }],
            successNote: "Opening your parcel…",
            expiredHref: "/express",
            expiredTitle: "This parcel booking expired. Please book it again.",
            expiredAction: "Book again",
            heldNoun: "parcel space is",
          }}
        />
        <aside className="card space-y-2 p-5 text-sm" aria-label="Parcel summary">
          <p className="font-display text-lg font-semibold">
            {parcel.trip.origin} → {parcel.trip.destination}
          </p>
          <p className="text-mist-400">
            Bus leaves {formatLongDate(parcel.trip.departureAt)}, {formatTime(parcel.trip.departureAt)}
          </p>
          <p>
            {PARCEL_BANDS[parcel.size].label}, {parcel.weightKg} kg{parcel.fragile ? ", fragile" : ""}: {parcel.contents}
          </p>
          <p className="text-mist-400">To {parcel.receiverName}</p>
          <p className="flex justify-between border-t border-white/10 pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatNaira(parcel.priceNgn)}</span>
          </p>
        </aside>
      </div>
    </div>
  );
}
