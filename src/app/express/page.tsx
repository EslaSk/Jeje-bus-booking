import type { Metadata } from "next";
import { io } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BagIcon } from "@/components/icons";
import { ParcelPriceBreakdown } from "@/components/express/price-breakdown";
import { ParcelQuoteForm } from "@/components/express/quote-form";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { getParcelTrips } from "@/lib/express/data";
import { parseQuote } from "@/lib/express/parcels";
import { calculateParcelPrice, PARCEL_BANDS } from "@/lib/pricing";
import { formatShortDate, formatTime } from "@/lib/time";
import { getRoutes } from "@/lib/trips";
import { T } from "@/components/i18n/t";

export const metadata: Metadata = {
  title: "Jeje Express: send a parcel",
  description:
    "Send parcels between Jeje terminals on our scheduled buses. Instant price, track it the whole way, collected with a code.",
};

export default function ExpressPage(props: PageProps<"/express">) {
  return (
    <main
      id="main"
      className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12"
    >
      <header className="relative isolate overflow-hidden rounded-3xl border border-emerald/25 px-5 py-10 sm:px-10 sm:py-14">
        <Image
          src="/images/express-handover.jpg"
          alt="A woman handing a parcel to a man outside a house"
          fill
          priority
          sizes="(min-width: 1024px) 1024px, 100vw"
          className="-z-20 object-cover object-[65%_22%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(10_22_51/0.94)_0%,rgb(10_22_51/0.8)_45%,rgb(10_22_51/0.35)_100%)] max-sm:bg-[linear-gradient(180deg,rgb(10_22_51/0.75)_0%,rgb(10_22_51/0.92)_100%)]"
        />
        <div className="max-w-xl space-y-3">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium tracking-wider text-accent uppercase">
            <BagIcon className="size-4" /> Jeje Express
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            <T k="express.title" />
          </h1>
          <p className="text-mist-200">
            <T k="express.intro" />
          </p>
          <p className="text-sm">
            <Link
              href="/express/track"
              className="text-accent underline-offset-4 hover:underline"
            >
              Track a parcel →
            </Link>
          </p>
        </div>
      </header>

      <Suspense fallback={<div className="skeleton h-96" />}>
        <Quote searchParams={props.searchParams} />
      </Suspense>

      <section
        aria-labelledby="how-title"
        className="band-light grid gap-3 py-10 sm:grid-cols-3"
      >
        <h2 id="how-title" className="sr-only">
          How it works
        </h2>
        {[
          [
            "1. Book and pay",
            "Pick a departure and pay online. You get a parcel code and a collection code.",
          ],
          [
            "2. Drop it off",
            "Bring it to the departure terminal at least 2 hours before the bus leaves, with the code written on it.",
          ],
          [
            "3. They collect",
            "We email you when it arrives. The receiver shows the collection code and a photo ID. We keep it 7 days.",
          ],
        ].map(([t, d]) => (
          <div key={t} className="card p-4">
            <p className="font-semibold">{t}</p>
            <p className="mt-1 text-sm text-mist-400">{d}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

async function Quote({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const values = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const routes = await getRoutes();
  const cities = {
    origins: [...new Set(routes.map((r) => r.origin))].sort(),
    destinations: [...new Set(routes.map((r) => r.destination))].sort(),
  };
  const quote = parseQuote(values);
  const route = quote.ok
    ? routes.find(
        (r) =>
          r.origin.toLowerCase() === quote.value.from.toLowerCase() &&
          r.destination.toLowerCase() === quote.value.to.toLowerCase(),
      )
    : undefined;
  const errors = quote.ok
    ? route
      ? {}
      : { to: "We don't run this route yet. Try another city pair." }
    : quote.touched
      ? quote.errors
      : {};

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
      <section className="card p-5 sm:p-6" aria-label="Parcel details">
        <ParcelQuoteForm cities={cities} values={values} errors={errors} />
      </section>
      {quote.ok && route ? (
        <Departures quote={quote.value} distanceKm={route.distanceKm} />
      ) : (
        <PriceGuide />
      )}
    </div>
  );
}

async function Departures({
  quote,
  distanceKm,
}: {
  quote: Extract<ReturnType<typeof parseQuote>, { ok: true }>["value"];
  distanceKm: number;
}) {
  await io(); // the departure list depends on the current time
  const price = calculateParcelPrice({
    size: quote.size,
    weightKg: quote.weightKg,
    distanceKm,
    fragile: quote.fragile,
    declaredValueNgn: quote.declaredValueNgn,
  });
  const trips = (await getParcelTrips(quote.from, quote.to, 7)).filter(
    (t) => t.unitsLeft >= PARCEL_BANDS[quote.size].units,
  );
  const params = (tripId: string) =>
    new URLSearchParams({
      trip: tripId,
      size: quote.size,
      kg: String(quote.weightKg),
      value: String(quote.declaredValueNgn),
      ...(quote.fragile ? { fragile: "1" } : {}),
    });

  return (
    <section
      className="card space-y-4 p-5 sm:p-6"
      aria-labelledby="quote-title"
    >
      <h2 id="quote-title" className="font-display text-lg font-semibold">
        {quote.from} → {quote.to}
      </h2>
      <ParcelPriceBreakdown price={price} distanceKm={distanceKm} />
      <div className="space-y-2 border-t border-white/5 pt-4">
        <h3 className="text-sm font-medium text-mist-300">
          Choose a bus (next 7 days)
        </h3>
        {trips.length === 0 ? (
          <p className="text-sm text-mist-400">
            No buses with parcel space in the next 7 days. Try a smaller size or
            another day.
          </p>
        ) : (
          <ul
            className="max-h-96 space-y-2 overflow-y-auto pr-1"
            data-testid="parcel-trips"
          >
            {trips.slice(0, 20).map((t) => (
              <li key={t.tripId}>
                <Link
                  href={`/express/send?${params(t.tripId)}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-3 py-2.5 text-sm hover:border-accent/40"
                >
                  <span className="flex items-center gap-2">
                    <VehicleGlyph
                      slug={t.vehicleTypeSlug}
                      className="h-4 w-8 text-accent"
                    />
                    <span>
                      <span className="font-medium">
                        {formatShortDate(t.departureAt)} ·{" "}
                        {formatTime(t.departureAt)}
                      </span>
                      <span className="block text-xs text-mist-400">
                        Drop off by{" "}
                        {formatTime(
                          new Date(Date.parse(t.departureAt) - 2 * 3_600_000),
                        )}{" "}
                        at {t.originTerminal}
                      </span>
                    </span>
                  </span>
                  <span className="text-accent">Send →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PriceGuide() {
  return (
    <section
      className="card space-y-3 p-5 sm:p-6"
      aria-labelledby="guide-title"
    >
      <h2 id="guide-title" className="font-display text-lg font-semibold">
        Prices
      </h2>
      <ul className="space-y-2 text-sm">
        {(Object.keys(PARCEL_BANDS) as (keyof typeof PARCEL_BANDS)[]).map(
          (s) => (
            <li key={s} className="flex justify-between gap-3">
              <span>
                <span className="font-medium">{PARCEL_BANDS[s].label}</span>
                <span className="block text-xs text-mist-400">
                  up to {PARCEL_BANDS[s].maxKg} kg
                </span>
              </span>
              <span className="text-right text-mist-300 tabular-nums">
                ₦{PARCEL_BANDS[s].baseNgn.toLocaleString("en-NG")}
                <span className="block text-xs text-mist-500">
                  + ₦{PARCEL_BANDS[s].per100KmNgn.toLocaleString("en-NG")} per
                  100 km
                </span>
              </span>
            </li>
          ),
        )}
      </ul>
      <p className="text-xs text-mist-500">
        Fragile handling ₦1,500. Optional cover: 1.5% of the value you declare
        (at least ₦300).
      </p>
    </section>
  );
}
