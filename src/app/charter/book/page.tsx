import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { CharterBookForm } from "@/components/charter/book-form";
import { CharterPriceBreakdown } from "@/components/charter/charter-price";
import { ChevronLeftIcon } from "@/components/icons";
import { requirePassenger } from "@/lib/auth/passenger";
import { charterQuoteParams, parseCharterQuote } from "@/lib/charter/charters";
import { formatNaira } from "@/lib/money";
import { calculateCharterPrice } from "@/lib/pricing";
import { formatLongDate, formatTime } from "@/lib/time";
import { getRoutes, getVehicleTypes } from "@/lib/trips";
import { getActiveConcierge } from "@/lib/prestige/concierge";

export const metadata: Metadata = { title: "Hire a vehicle", robots: { index: false } };

export default function CharterBookPage(props: PageProps<"/charter/book">) {
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <BookView searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function BookView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  await io(); // the notice period depends on the current time
  const values = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const quote = parseCharterQuote(values);
  const profile = await requirePassenger(`/charter/book?${new URLSearchParams(values)}`);
  const [routes, types] = await Promise.all([getRoutes(), getVehicleTypes()]);
  const route = quote.ok ? routes.find((r) => r.origin === quote.value.from && r.destination === quote.value.to) : undefined;
  const type = quote.ok ? types.find((t) => t.slug === quote.value.vehicleTypeSlug) : undefined;

  if (!quote.ok || !route || !type || quote.value.passengers > type.seatCount) {
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-xl font-semibold">Let&apos;s check those trip details</h1>
        <p className="mt-2 text-sm text-mist-400">{quote.ok ? "That vehicle can't take this trip." : Object.values(quote.errors)[0]}</p>
        <Link href={`/charter?${new URLSearchParams(values)}`} className="btn-primary mt-5">
          Back to prices
        </Link>
      </div>
    );
  }

  const q = quote.value;
  const concierge = q.vehicleTypeSlug === "prestige" && Boolean(await getActiveConcierge(profile.userId));
  const price = calculateCharterPrice({ vehicleTypeSlug: q.vehicleTypeSlug, distanceKm: route.distanceKm, returnTrip: q.returnTrip, nights: q.nights, doorToDoor: q.doorToDoor, concierge });
  const params = charterQuoteParams(q);

  return (
    <div className="space-y-6">
      <Link href={`/charter?${params}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" /> Change vehicle or dates
      </Link>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Hire a {type.name.toLowerCase()}</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section className="card p-5 sm:p-6" aria-label="Pickup and contact">
          <CharterBookForm
            hidden={Object.fromEntries(params)}
            defaults={{ pickupPoint: q.doorToDoor ? "" : route.originTerminal, contactName: profile.fullName, contactPhone: profile.phone }}
            doorToDoor={q.doorToDoor}
            totalLabel={formatNaira(price.totalNgn)}
          />
        </section>
        <aside className="card space-y-4 p-5" aria-label="Charter summary">
          <div>
            <p className="font-display text-lg font-semibold">
              {q.from} → {q.to}
              {q.returnTrip ? " and back" : ""}
            </p>
            <p className="text-sm text-mist-400">
              Pickup {formatLongDate(q.pickupAt)}, {formatTime(q.pickupAt)}
            </p>
            {q.returnAt && (
              <p className="text-sm text-mist-400">
                Return pickup {formatLongDate(q.returnAt)}, {formatTime(q.returnAt)}
              </p>
            )}
            <p className="text-sm text-mist-400">
              {type.name}, {q.passengers} of {type.seatCount} seats
            </p>
          </div>
          <CharterPriceBreakdown price={price} distanceKm={route.distanceKm} />
          {q.vehicleTypeSlug === "prestige" && (
            <Link
              href={`/charter/book?${charterQuoteParams({ ...q, doorToDoor: !q.doorToDoor })}`}
              className="block text-sm text-accent underline-offset-4 hover:underline"
              data-testid="toggle-d2d"
            >
              {q.doorToDoor ? "Use a Jeje lounge or terminal instead" : "Add door-to-door pickup and drop-off"}
            </Link>
          )}
          {concierge && <p className="text-xs text-accent">Jeje Concierge member: 10% off applied.</p>}
        </aside>
      </div>
    </div>
  );
}
