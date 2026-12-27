import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { CharterPriceBreakdown } from "@/components/charter/charter-price";
import { CharterQuoteForm } from "@/components/charter/quote-form";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { CHARTERABLE, charterQuoteParams, parseCharterQuote, type CharterQuote } from "@/lib/charter/charters";
import { charterVehiclesFree } from "@/lib/charter/data";
import { calculateCharterPrice, PRESTIGE_DOOR_TO_DOOR_NGN } from "@/lib/pricing";
import { addDays, formatLongDate, formatTime, lagosDateString } from "@/lib/time";
import { getRoutes, getVehicleTypes } from "@/lib/trips";
import type { RouteSummary } from "@/lib/types";
import { T } from "@/components/i18n/t";
import { getPassengerSession } from "@/lib/auth/passenger";
import { formatNaira } from "@/lib/money";
import { getActiveConcierge } from "@/lib/prestige/concierge";

export const metadata: Metadata = {
  title: "Jeje Charter: hire a whole bus",
  description: "Hire a whole Sienna, Hiace or coach with a professional driver for weddings, church trips, schools and teams. Instant price.",
};

export default function CharterPage(props: PageProps<"/charter">) {
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl space-y-3">
        <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium tracking-wider text-accent uppercase">
          Jeje Charter
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          <T k="charter.title" />
        </h1>
        <p className="text-mist-300">
          <T k="charter.intro" />
        </p>
      </header>
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Quote searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Quote({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  await io(); // the earliest pickup date depends on today
  const values = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const routes = await getRoutes();
  const cities = { origins: [...new Set(routes.map((r) => r.origin))].sort(), destinations: [...new Set(routes.map((r) => r.destination))].sort() };
  // The vehicle is chosen from the results, so any valid type will do here.
  const quote = parseCharterQuote({ ...values, type: CHARTERABLE.includes(values.type ?? "") ? values.type : CHARTERABLE[0] });
  const route = quote.ok ? routes.find((r) => r.origin === quote.value.from && r.destination === quote.value.to) : undefined;
  const errors = quote.ok ? (route ? {} : { to: "We don't run this route yet. Try another city pair." }) : quote.touched ? quote.errors : {};

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section className="card p-5 sm:p-6" aria-label="Trip details">
        <CharterQuoteForm cities={cities} values={values} errors={errors} minDate={addDays(lagosDateString(), 2)} />
      </section>
      {quote.ok && route ? <Vehicles quote={quote.value} route={route} /> : <Guide />}
    </div>
  );
}

async function Vehicles({ quote, route }: { quote: CharterQuote; route: RouteSummary }) {
  const types = (await getVehicleTypes()).filter((t) => CHARTERABLE.includes(t.slug));
  // Same window the database uses: one way, the vehicle drives back empty.
  const endsAt = new Date(Date.parse(quote.returnAt ?? quote.pickupAt) + (quote.returnAt ? 1 : 2) * route.durationMinutes * 60_000).toISOString();
  const [free, session] = await Promise.all([Promise.all(types.map((t) => charterVehiclesFree(t.slug, quote.pickupAt, endsAt))), getPassengerSession()]);
  const concierge = session.status === "passenger" && Boolean(await getActiveConcierge(session.profile.userId));

  return (
    <section className="space-y-3" aria-labelledby="vehicles-title">
      <div>
        <h2 id="vehicles-title" className="font-display text-lg font-semibold">
          {quote.from} → {quote.to}
          {quote.returnTrip ? " and back" : ""}
        </h2>
        <p className="text-sm text-mist-400">
          Pickup {formatLongDate(quote.pickupAt)}, {formatTime(quote.pickupAt)} · {quote.passengers} {quote.passengers === 1 ? "person" : "people"}
          {quote.returnAt ? ` · back ${formatLongDate(quote.returnAt)}, ${formatTime(quote.returnAt)}` : ""}
        </p>
      </div>
      <ul className="space-y-3" data-testid="charter-vehicles">
        {types.map((t, i) => {
          const price = calculateCharterPrice({ vehicleTypeSlug: t.slug, distanceKm: route.distanceKm, returnTrip: quote.returnTrip, nights: quote.nights, concierge });
          const tooSmall = quote.passengers > t.seatCount;
          const bookable = !tooSmall && free[i] > 0;
          const href = `/charter/book?${charterQuoteParams({ ...quote, vehicleTypeSlug: t.slug, doorToDoor: false })}`;
          const prestige = t.slug === "prestige";
          return (
            <li key={t.slug} className={`card space-y-3 p-4 ${bookable ? "" : "opacity-70"}`} data-testid={`charter-option-${t.slug}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-semibold">
                  <VehicleGlyph slug={t.slug} className="h-5 w-10 text-accent" />
                  {t.name}
                </p>
                <p className="text-xs text-mist-400">{t.seatCount} passenger seats</p>
              </div>
              <CharterPriceBreakdown price={price} distanceKm={route.distanceKm} />
              {tooSmall ? (
                <p className="text-sm text-mist-400">Too small for {quote.passengers} people.</p>
              ) : free[i] === 0 ? (
                <p className="text-sm text-mist-400">Fully booked for these dates.</p>
              ) : (
                <div className="space-y-2">
                  <Link href={href} className="btn-primary w-full justify-center">
                    Hire this {t.name.toLowerCase()}
                  </Link>
                  {prestige && (
                    <Link href={`/charter/book?${charterQuoteParams({ ...quote, vehicleTypeSlug: t.slug, doorToDoor: true })}`} className="btn-ghost w-full justify-center text-sm">
                      With door-to-door (+{formatNaira(PRESTIGE_DOOR_TO_DOOR_NGN)} a leg)
                    </Link>
                  )}
                </div>
              )}
              {prestige && (
                <p className="text-xs text-mist-400">
                  Drinks, snacks, welcome pack and meet &amp; greet included.{" "}
                  <Link href="/prestige" className="text-accent underline-offset-4 hover:underline">
                    About Prestige
                  </Link>
                  {concierge ? " · Concierge price" : ""}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Guide() {
  return (
    <section className="card space-y-3 p-5 text-sm sm:p-6" aria-labelledby="guide-title">
      <h2 id="guide-title" className="font-display text-lg font-semibold">
        How it works
      </h2>
      <ol className="list-decimal space-y-2 pl-5 text-mist-300">
        <li>Tell us where, when and how many. Prices show for every vehicle.</li>
        <li>Book at least 48 hours ahead and pay online.</li>
        <li>We assign a vehicle and a driver and email you their name and plate.</li>
        <li>The driver picks you up where you choose: a Jeje terminal, a church, a hotel, a home.</li>
      </ol>
      <p className="text-xs text-mist-500">Prices include fuel, the driver, and tolls. A return trip is 10% off the way back, plus a charge for each night the vehicle waits.</p>
    </section>
  );
}
