import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PrestigeLayout } from "@/components/prestige/prestige-layout";
import { CheckIcon } from "@/components/icons";
import { formatNaira } from "@/lib/money";
import { LOUNGES_ARE_PLACEHOLDERS, PRESTIGE_INCLUDED, PRESTIGE_LOUNGES } from "@/lib/prestige/lounges";
import { calculateCharterPrice, CONCIERGE_PRESTIGE_PERCENT, PRESTIGE_DOOR_TO_DOOR_NGN } from "@/lib/pricing";
import { getRoutes } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Jeje Prestige: the VIP Mercedes V-Class",
  description: "Hire a 6-seat Mercedes-Benz V-Class with leather captain's chairs, drinks, snacks, a welcome pack, meet & greet and door-to-door service.",
};

export default function PrestigePage() {
  return (
    <main id="main" className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-14">
      <section
        className="relative isolate grid gap-8 overflow-hidden rounded-3xl border border-accent/20 px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center"
        aria-labelledby="prestige-title"
      >
        <Image
          src="/images/prestige-van.jpg"
          alt="A dark grey Mercedes-Benz van with tinted windows"
          fill
          priority
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="-z-20 object-cover object-[50%_60%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(10_22_51/0.92)_0%,rgb(10_22_51/0.78)_45%,rgb(10_22_51/0.55)_100%)] max-lg:bg-[linear-gradient(180deg,rgb(10_22_51/0.7)_0%,rgb(10_22_51/0.9)_60%,rgb(10_22_51/0.96)_100%)]"
        />
        <div className="space-y-4">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium tracking-wider text-accent uppercase">Jeje Prestige</p>
          <h1 id="prestige-title" className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            The whole V-Class. Just your people.
          </h1>
          <p className="max-w-xl text-mist-200">
            A Mercedes-Benz V-Class with six leather captain&apos;s chairs, hired as a whole vehicle with a senior Jeje driver and a host. For executives, families,
            weddings and visitors who should arrive rested.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/charter" className="btn-primary">
              Get a Prestige price
            </Link>
            <Link href="/prestige/concierge" className="btn-ghost">
              Jeje Concierge
            </Link>
          </div>
          <Link href="/prestige/360" className="group inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-bright">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-full border border-accent/50 bg-accent/10 text-[0.65rem] font-semibold group-hover:bg-accent/20">
              360°
            </span>
            See the V-Class in 360°, inside and out →
          </Link>
        </div>
        <Suspense fallback={<div className="skeleton mx-auto h-80 w-full max-w-xs" />}>
          <PrestigeLayout />
        </Suspense>
      </section>

      <section className="band-light grid gap-6 py-12 md:grid-cols-2" aria-labelledby="included-title">
        <div className="space-y-3">
          <h2 id="included-title" className="font-display text-2xl font-semibold">
            Included on every Prestige trip
          </h2>
          <ul className="space-y-2.5">
            {PRESTIGE_INCLUDED.map((item) => (
              <li key={item} className="flex gap-3 text-sm text-mist-200">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                {item}
              </li>
            ))}
          </ul>
          <p className="text-sm text-mist-400">
            Add door-to-door service for {formatNaira(PRESTIGE_DOOR_TO_DOOR_NGN)} a leg: we pick you up at your door and drop you at your destination&apos;s.
          </p>
        </div>
        <Suspense fallback={<div className="skeleton h-48" />}>
          <SamplePrices />
        </Suspense>
      </section>

      <section className="space-y-4" aria-labelledby="lounges-title">
        <div>
          <h2 id="lounges-title" className="font-display text-2xl font-semibold">
            Prestige lounges
          </h2>
          <p className="text-sm text-mist-400">Wait in comfort before you leave: Wi-Fi, drinks, and a host who calls you when the V-Class is at the door.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="lounges">
          {PRESTIGE_LOUNGES.map((l) => (
            <li key={l.city} className="card p-4">
              <p className="text-xs tracking-wider text-mist-400 uppercase">{l.city}</p>
              <p className="mt-1 font-semibold">{l.name}</p>
              <p className="text-sm text-mist-400">{l.area}</p>
              <p className="mt-2 text-xs text-mist-500">Open {l.hours}</p>
            </li>
          ))}
        </ul>
        {LOUNGES_ARE_PLACEHOLDERS && <p className="text-xs text-mist-500">Demo: lounge locations are illustrative.</p>}
      </section>

      <section className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="concierge-title">
        <div>
          <h2 id="concierge-title" className="font-display text-xl font-semibold">
            Travel often? Join Jeje Concierge
          </h2>
          <p className="text-sm text-mist-400">{CONCIERGE_PRESTIGE_PERCENT}% off every Prestige hire, a named concierge on WhatsApp, and lounge access with a guest.</p>
        </div>
        <Link href="/prestige/concierge" className="btn-primary shrink-0">
          See membership
        </Link>
      </section>
    </main>
  );
}

async function SamplePrices() {
  const routes = await getRoutes();
  const pairs: [string, string][] = [
    ["Abuja", "Lagos"],
    ["Lagos", "Ibadan"],
    ["Abuja", "Kano"],
  ];
  const rows = pairs.flatMap(([from, to]) => {
    const r = routes.find((x) => x.origin === from && x.destination === to);
    return r ? [{ from, to, km: r.distanceKm, price: calculateCharterPrice({ vehicleTypeSlug: "prestige", distanceKm: r.distanceKm }).totalNgn }] : [];
  });
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-display text-lg font-semibold">Sample prices, whole V-Class one way</h2>
      <table className="w-full text-sm" data-testid="prestige-prices">
        <caption className="sr-only">Prestige V-Class prices for the whole vehicle, one way</caption>
        <thead>
          <tr className="text-left text-xs text-mist-400">
            <th scope="col" className="pb-2 font-medium">
              Route
            </th>
            <th scope="col" className="pb-2 text-right font-medium">
              Price
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.from}-${r.to}`} className="border-t border-white/5">
              <td className="py-2">
                {r.from} → {r.to} <span className="text-xs text-mist-500">({r.km} km)</span>
              </td>
              <td className="py-2 text-right tabular-nums">{formatNaira(r.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-mist-500">Up to 6 people. Return trips are 10% off the way back. Prices include fuel, tolls, driver and host.</p>
    </div>
  );
}
