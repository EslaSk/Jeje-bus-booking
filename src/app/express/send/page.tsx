import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { ParcelPriceBreakdown } from "@/components/express/price-breakdown";
import { ParcelSendForm } from "@/components/express/send-form";
import { ChevronLeftIcon } from "@/components/icons";
import { requirePassenger } from "@/lib/auth/passenger";
import { getParcelTrips } from "@/lib/express/data";
import { parseQuote } from "@/lib/express/parcels";
import { formatNaira } from "@/lib/money";
import { calculateParcelPrice, PARCEL_BANDS } from "@/lib/pricing";
import { createPublicClient } from "@/lib/supabase/public";
import { formatLongDate, formatTime } from "@/lib/time";
import { isUuid } from "@/lib/trips";

export const metadata: Metadata = { title: "Send a parcel", robots: { index: false } };

export default function SendParcelPage(props: PageProps<"/express/send">) {
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <SendView searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function SendView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const values = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const tripId = values.trip ?? "";
  await io(); // drop-off windows depend on the current time
  const profile = await requirePassenger(`/express/send?${new URLSearchParams(values)}`);

  const { data: trip } = isUuid(tripId)
    ? await createPublicClient().from("trips").select("id, routes!inner(origin, destination)").eq("id", tripId).maybeSingle<{ id: string; routes: { origin: string; destination: string } }>()
    : { data: null };
  const quote = trip ? parseQuote({ ...values, from: trip.routes.origin, to: trip.routes.destination }) : null;
  const listing = trip && quote?.ok ? (await getParcelTrips(trip.routes.origin, trip.routes.destination, 30)).find((t) => t.tripId === tripId) : undefined;

  if (!trip || !quote?.ok || !listing || listing.unitsLeft < PARCEL_BANDS[quote.value.size].units) {
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-xl font-semibold">This departure can&apos;t take your parcel</h1>
        <p className="mt-2 text-sm text-mist-400">Drop-off may have closed, or the bus has no parcel space left.</p>
        <Link href="/express" className="btn-primary mt-5">
          Choose another bus
        </Link>
      </div>
    );
  }

  const q = quote.value;
  const price = calculateParcelPrice({ size: q.size, weightKg: q.weightKg, distanceKm: listing.distanceKm, fragile: q.fragile, declaredValueNgn: q.declaredValueNgn });
  const back = new URLSearchParams({ from: q.from, to: q.to, size: q.size, kg: String(q.weightKg), value: String(q.declaredValueNgn), ...(q.fragile ? { fragile: "1" } : {}) });
  const dropBy = new Date(Date.parse(listing.departureAt) - 2 * 3_600_000);

  return (
    <div className="space-y-6">
      <Link href={`/express?${back}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" /> Change bus or parcel
      </Link>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Send a parcel</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section className="card p-5 sm:p-6" aria-label="Sender and receiver">
          <ParcelSendForm
            hidden={{ trip: tripId, size: q.size, kg: String(q.weightKg), value: String(q.declaredValueNgn), ...(q.fragile ? { fragile: "1" } : {}) }}
            defaults={{ senderName: profile.fullName, senderPhone: profile.phone }}
            totalLabel={formatNaira(price.totalNgn)}
          />
        </section>
        <aside className="card space-y-4 p-5" aria-label="Parcel summary">
          <div>
            <p className="font-display text-lg font-semibold">
              {listing.origin} → {listing.destination}
            </p>
            <p className="text-sm text-mist-400">
              Bus leaves {formatLongDate(listing.departureAt)}, {formatTime(listing.departureAt)}
            </p>
          </div>
          <p className="rounded-2xl bg-accent/10 px-3 py-2 text-sm">
            Drop off at <span className="font-medium">{listing.originTerminal}</span> by <span className="font-medium">{formatTime(dropBy)}</span>.
            Collect at {listing.destinationTerminal}.
          </p>
          <p className="text-sm text-mist-300">
            {PARCEL_BANDS[q.size].label}, {q.weightKg} kg{q.fragile ? ", fragile" : ""}
            {q.declaredValueNgn ? `, covered for ${formatNaira(q.declaredValueNgn)}` : ", no cover"}
          </p>
          <ParcelPriceBreakdown price={price} distanceKm={listing.distanceKm} />
        </aside>
      </div>
    </div>
  );
}
