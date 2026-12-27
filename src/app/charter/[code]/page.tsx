import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { WorkTrip } from "@/components/business/work-trip";
import { ChevronLeftIcon } from "@/components/icons";
import { ACCOUNT } from "@/lib/auth/paths";
import { requirePassenger } from "@/lib/auth/passenger";
import { CHARTER_STATUS_LABELS } from "@/lib/charter/charters";
import { getCharter, getCharterCrew } from "@/lib/charter/data";
import { normalizeCharterCode } from "@/lib/codes";
import { formatNaira } from "@/lib/money";
import { formatNigerianPhone } from "@/lib/passenger";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your charter", robots: { index: false } };

export default function CharterDetailPage(props: PageProps<"/charter/[code]">) {
  return (
    <main id="main" className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton label="Loading your charter…" />}>
        <CharterView params={props.params} />
      </Suspense>
    </main>
  );
}

async function CharterView({ params }: { params: Promise<{ code: string }> }) {
  await io(); // expiry depends on the current time
  const code = normalizeCharterCode(decodeURIComponent((await params).code));
  if (!code) notFound();
  await requirePassenger(`/charter/${code}`);
  const c = await getCharter(code);
  if (!c) notFound();
  if (c.status === "pending") redirect(`/charter/${code}/pay`);
  const crew = c.status === "confirmed" || c.status === "completed" ? await getCharterCrew(code) : null;

  return (
    <div className="space-y-6">
      <Link href={ACCOUNT} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" /> Your account
      </Link>
      <header>
        <p className="text-sm text-mist-400">
          Charter{" "}
          <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="charter-code">
            {c.code}
          </span>
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
          {c.origin} → {c.destination}
          {c.returnAt ? " and back" : ""}
        </h1>
        <p className="mt-2">
          <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-xs text-accent" data-testid="charter-status">
            {CHARTER_STATUS_LABELS[c.status]}
          </span>
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        <section className="card space-y-3 p-5" aria-labelledby="crew-title">
          <h2 id="crew-title" className="font-display text-lg font-semibold">
            Your vehicle and driver
          </h2>
          {crew ? (
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm" data-testid="charter-crew">
              <dt className="text-mist-400">Driver</dt>
              <dd>
                {crew.driverFirstName}, {crew.driverYears} years driving
              </dd>
              <dt className="text-mist-400">Vehicle</dt>
              <dd>{crew.vehicleName}</dd>
              <dt className="text-mist-400">Plate</dt>
              <dd className="font-mono">{crew.plateNumber}</dd>
            </dl>
          ) : c.status === "paid" ? (
            <p className="text-sm text-mist-300">We&apos;re assigning a vehicle and a driver. We&apos;ll email you their name and plate at least a day before pickup.</p>
          ) : (
            <p className="text-sm text-mist-400">{c.status === "cancelled" ? "This charter was cancelled." : "No crew assigned."}</p>
          )}
          {crew && <p className="text-xs text-mist-500">Check the plate before anyone boards.</p>}
        </section>

        <section className="card space-y-3 p-5 text-sm" aria-labelledby="details-title">
          <h2 id="details-title" className="font-display text-lg font-semibold">
            Details
          </h2>
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
            <dt className="text-mist-400">Pickup</dt>
            <dd>
              {formatLongDate(c.pickupAt)}, {formatTime(c.pickupAt)}
            </dd>
            <dt className="text-mist-400">From</dt>
            <dd>{c.pickupPoint}</dd>
            {c.dropoffPoint && (
              <>
                <dt className="text-mist-400">Drop-off</dt>
                <dd>{c.dropoffPoint} (door-to-door)</dd>
              </>
            )}
            {c.returnAt && (
              <>
                <dt className="text-mist-400">Return pickup</dt>
                <dd>
                  {formatLongDate(c.returnAt)}, {formatTime(c.returnAt)}
                </dd>
              </>
            )}
            <dt className="text-mist-400">Vehicle</dt>
            <dd>
              {c.vehicleType.name}, {c.passengerCount} people
            </dd>
            <dt className="text-mist-400">Contact</dt>
            <dd>
              {c.contactName}, {formatNigerianPhone(c.contactPhone)}
            </dd>
            {c.notes && (
              <>
                <dt className="text-mist-400">Notes</dt>
                <dd className="whitespace-pre-line">{c.notes}</dd>
              </>
            )}
            <dt className="text-mist-400">Paid</dt>
            <dd className="tabular-nums">{formatNaira(c.priceNgn)}</dd>
          </dl>
          <p className="pt-2">
            <Link href="/account/messages/new?topic=other" className="text-accent underline-offset-4 hover:underline">
              Change or cancel this charter
            </Link>
          </p>
        </section>
      </div>
      {c.status !== "cancelled" && c.status !== "expired" && (
        <Suspense fallback={null}>
          <WorkTrip code={c.code} />
        </Suspense>
      )}
    </div>
  );
}
