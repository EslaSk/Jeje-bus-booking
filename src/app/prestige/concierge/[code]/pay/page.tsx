import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { HoldTimer } from "@/components/booking/hold-timer";
import { Checkout } from "@/components/checkout/checkout";
import { DemoBanner } from "@/components/checkout/demo-banner";
import { completeConciergePayment } from "@/app/prestige/actions";
import { requirePassenger } from "@/lib/auth/passenger";
import { isConciergeCode } from "@/lib/codes";
import { demoTransferAccount } from "@/lib/payments/demo-account";
import { getConciergeByCode } from "@/lib/prestige/concierge";

export const metadata: Metadata = { title: "Pay for Jeje Concierge", robots: { index: false } };

export default function ConciergePayPage(props: PageProps<"/prestige/concierge/[code]/pay">) {
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <DemoBanner />
      <Suspense fallback={<BookingSkeleton label="Loading payment…" />}>
        <PayView params={props.params} />
      </Suspense>
    </main>
  );
}

async function PayView({ params }: { params: Promise<{ code: string }> }) {
  await io();
  const code = decodeURIComponent((await params).code).toUpperCase();
  if (!isConciergeCode(code)) notFound();
  const profile = await requirePassenger(`/prestige/concierge/${code}/pay`);
  const m = await getConciergeByCode(code);
  if (!m) notFound();
  if (m.status === "active") redirect("/prestige/concierge");
  if (m.status === "expired") {
    return (
      <div className="card p-6 text-center">
        <h1 className="font-display text-xl font-semibold">This sign-up expired</h1>
        <p className="mt-2 text-sm text-mist-400">No payment was taken.</p>
        <Link href="/prestige/concierge" className="btn-primary mt-5">
          Start again
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">
            Membership <span className="font-mono font-semibold text-mist-100">{m.code}</span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Join Jeje Concierge</h1>
        </div>
        {m.expiresAt && <HoldTimer expiresAt={m.expiresAt} label="Price held for you" placeholder="30:00" maxMs={30 * 60_000} />}
      </header>
      <Checkout
        reference={m.code}
        amountNgn={m.priceNgn}
        email={profile.email}
        tripId=""
        seats={[]}
        transferAccount={demoTransferAccount(m.code)}
        purchase={{
          complete: completeConciergePayment,
          successHref: "/prestige/concierge",
          successItems: [{ label: "Jeje Concierge, 1 year", code: m.code }],
          successNote: "Welcome to Jeje Concierge…",
          expiredHref: "/prestige/concierge",
          expiredTitle: "This sign-up expired. Please start again.",
          expiredAction: "Start again",
          heldNoun: "price is",
        }}
      />
    </div>
  );
}
