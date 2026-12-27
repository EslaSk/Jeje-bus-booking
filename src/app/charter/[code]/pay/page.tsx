import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { HoldTimer } from "@/components/booking/hold-timer";
import { Checkout } from "@/components/checkout/checkout";
import { DemoBanner } from "@/components/checkout/demo-banner";
import { completeCharterPayment } from "@/app/charter/actions";
import { requirePassenger } from "@/lib/auth/passenger";
import { getCharter } from "@/lib/charter/data";
import { normalizeCharterCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { demoTransferAccount } from "@/lib/payments/demo-account";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Pay for your charter", robots: { index: false } };

export default function CharterPayPage(props: PageProps<"/charter/[code]/pay">) {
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
  const code = normalizeCharterCode(decodeURIComponent((await params).code));
  if (!code) notFound();
  const profile = await requirePassenger(`/charter/${code}/pay`);
  const charter = await getCharter(code);
  if (!charter) notFound();
  if (charter.status !== "pending" && charter.status !== "expired") redirect(`/charter/${code}`);
  if (charter.status === "expired") {
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-xl font-semibold">This charter booking expired</h1>
        <p className="mt-2 text-sm text-mist-400">Unpaid charters are held for 30 minutes. No payment was taken.</p>
        <Link href="/charter" className="btn-primary mt-5">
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
            Charter{" "}
            <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="charter-code">
              {charter.code}
            </span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Pay for your charter</h1>
        </div>
        {charter.expiresAt && <HoldTimer expiresAt={charter.expiresAt} label="Vehicle held for you" placeholder="30:00" maxMs={30 * 60_000} />}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <Checkout
          reference={charter.code}
          amountNgn={charter.priceNgn}
          email={profile.email}
          tripId=""
          seats={[]}
          transferAccount={demoTransferAccount(charter.code)}
          purchase={{
            complete: completeCharterPayment,
            successHref: `/charter/${charter.code}`,
            successItems: [{ label: charter.vehicleType.name, code: charter.code }],
            successNote: "Opening your charter…",
            expiredHref: "/charter",
            expiredTitle: "This charter booking expired. Please book it again.",
            expiredAction: "Book again",
            heldNoun: "vehicle is",
          }}
        />
        <aside className="card space-y-2 p-5 text-sm" aria-label="Charter summary">
          <p className="font-display text-lg font-semibold">
            {charter.origin} → {charter.destination}
            {charter.returnAt ? " and back" : ""}
          </p>
          <p className="text-mist-400">
            Pickup {formatLongDate(charter.pickupAt)}, {formatTime(charter.pickupAt)}
          </p>
          <p>
            {charter.vehicleType.name}, {charter.passengerCount} people, from {charter.pickupPoint}
          </p>
          <p className="flex justify-between border-t border-white/10 pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatNaira(charter.priceNgn)}</span>
          </p>
        </aside>
      </div>
    </div>
  );
}
