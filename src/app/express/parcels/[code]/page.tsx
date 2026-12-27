import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { ParcelTimeline } from "@/components/express/parcel-timeline";
import { ChevronLeftIcon } from "@/components/icons";
import { ACCOUNT } from "@/lib/auth/paths";
import { requirePassenger } from "@/lib/auth/passenger";
import { normalizeParcelCode } from "@/lib/codes";
import { getParcel } from "@/lib/express/data";
import { PARCEL_STATUS_LABELS } from "@/lib/express/parcels";
import { formatNaira } from "@/lib/money";
import { PARCEL_BANDS } from "@/lib/pricing";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your parcel", robots: { index: false } };

export default function ParcelPage(props: PageProps<"/express/parcels/[code]">) {
  return (
    <main id="main" className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton label="Loading your parcel…" />}>
        <ParcelView params={props.params} />
      </Suspense>
    </main>
  );
}

async function ParcelView({ params }: { params: Promise<{ code: string }> }) {
  await io(); // expiry and sign-in checks depend on the current time
  const code = normalizeParcelCode(decodeURIComponent((await params).code));
  if (!code) notFound();
  await requirePassenger(`/express/parcels/${code}`);
  const p = await getParcel(code);
  if (!p) notFound();
  if (p.status === "pending") redirect(`/express/parcels/${code}/pay`);
  const dropBy = new Date(Date.parse(p.trip.departureAt) - 2 * 3_600_000);
  const live = !["collected", "cancelled", "expired"].includes(p.status);

  return (
    <div className="space-y-6">
      <Link href={ACCOUNT} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" /> Your account
      </Link>
      <header>
        <p className="text-sm text-mist-400">
          Parcel code{" "}
          <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="parcel-code">
            {p.code}
          </span>
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          {p.trip.origin} → {p.trip.destination}
        </h1>
        <p className="mt-1 text-sm">
          <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-xs text-accent" data-testid="parcel-status">
            {PARCEL_STATUS_LABELS[p.status]}
          </span>
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <section className="card space-y-4 p-5" aria-labelledby="next-title">
          <h2 id="next-title" className="font-display text-lg font-semibold">
            What happens next
          </h2>
          {p.status === "paid" && (
            <p className="text-sm">
              Write <span className="font-mono font-semibold">{p.code}</span> on the parcel and bring it to{" "}
              <span className="font-medium">{p.trip.originTerminal}</span> by{" "}
              <span className="font-medium">
                {formatLongDate(dropBy)}, {formatTime(dropBy)}
              </span>
              .
            </p>
          )}
          {live && (
            <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4">
              <p className="text-xs tracking-wider text-mist-400 uppercase">Collection code</p>
              <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em]" data-testid="collection-code">
                {p.collectionCode}
              </p>
              <p className="mt-2 text-xs text-mist-400">
                Send this to {p.receiverName} only. They show it with a photo ID at {p.trip.destinationTerminal}. We keep parcels for 7 days after arrival.
              </p>
            </div>
          )}
          <ParcelTimeline parcel={p} />
        </section>

        <section className="card space-y-3 p-5 text-sm" aria-labelledby="details-title">
          <h2 id="details-title" className="font-display text-lg font-semibold">
            Details
          </h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
            <dt className="text-mist-400">Bus</dt>
            <dd>
              {formatLongDate(p.trip.departureAt)}, {formatTime(p.trip.departureAt)}
            </dd>
            <dt className="text-mist-400">Parcel</dt>
            <dd>
              {PARCEL_BANDS[p.size].label}, {p.weightKg} kg{p.fragile ? ", fragile" : ""}
            </dd>
            <dt className="text-mist-400">Contents</dt>
            <dd>{p.contents}</dd>
            <dt className="text-mist-400">Receiver</dt>
            <dd>
              {p.receiverName}, {p.receiverPhone}
            </dd>
            <dt className="text-mist-400">Cover</dt>
            <dd>{p.declaredValueNgn ? `Up to ${formatNaira(p.declaredValueNgn)}` : "None"}</dd>
            <dt className="text-mist-400">Paid</dt>
            <dd className="tabular-nums">{formatNaira(p.priceNgn)}</dd>
          </dl>
          <p className="pt-2">
            <Link href={`/account/messages/new?topic=other`} className="text-accent underline-offset-4 hover:underline">
              Need help with this parcel?
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
