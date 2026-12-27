import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { ParcelStepForm } from "@/components/express/parcel-step-form";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/operator/ui";
import { normalizeParcelCode } from "@/lib/codes";
import { getParcel, listParcelsAwaitingCollection, listParcelsForOperator, type Parcel } from "@/lib/express/data";
import { NEXT_STEP, PARCEL_STATUS_LABELS } from "@/lib/express/parcels";
import { requireOperator } from "@/lib/operator/auth";
import { formatNigerianPhone } from "@/lib/passenger";
import { PARCEL_BANDS } from "@/lib/pricing";
import { addDays, formatLongDate, formatShortDate, formatTime, isDateString, lagosDateString, lagosLocalToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Parcels" };

export default function ParcelsPage(props: PageProps<"/operator/parcels">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Parcels searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Parcels({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const requested = typeof params.date === "string" && isDateString(params.date) ? params.date : null;
  await requireOperator(`/operator/parcels${requested ? `?date=${requested}` : ""}`);
  await io();
  const today = lagosDateString();
  const date = requested ?? today;
  const searched = typeof params.code === "string" ? params.code.trim() : "";
  const code = searched ? normalizeParcelCode(searched) : null;
  const [found, onDay, waiting] = await Promise.all([
    code ? getParcel(code) : Promise.resolve(null),
    listParcelsForOperator(lagosLocalToUtc(date, "00:00")!, lagosLocalToUtc(addDays(date, 1), "00:00")!),
    listParcelsAwaitingCollection(),
  ]);

  return (
    <>
      <PageHeader title="Parcels" description={`Jeje Express parcels on buses leaving ${formatLongDate(date)}${date === today ? " (today)" : ""}`} />
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/operator/parcels?date=${addDays(date, -1)}`} className="btn-ghost px-3 py-2 text-sm">
          ← {formatShortDate(addDays(date, -1))}
        </Link>
        <form action="/operator/parcels" className="flex items-center gap-2">
          <label htmlFor="parcel-date" className="sr-only">
            Show parcels on
          </label>
          <input id="parcel-date" name="date" type="date" defaultValue={date} className="field w-auto py-2" />
          <button type="submit" className="btn-ghost px-3 py-2 text-sm">
            Go
          </button>
        </form>
        <Link href={`/operator/parcels?date=${addDays(date, 1)}`} className="btn-ghost px-3 py-2 text-sm">
          {formatShortDate(addDays(date, 1))} →
        </Link>
        {date !== today && (
          <Link href="/operator/parcels" className="text-sm text-mist-400 hover:text-accent">
            Today
          </Link>
        )}
        <form action="/operator/parcels" className="flex items-center gap-2 sm:ml-auto" role="search">
          <label htmlFor="parcel-code" className="sr-only">
            Find a parcel by code
          </label>
          <input id="parcel-code" name="code" defaultValue={searched} placeholder="JX-XXXXXX" className="field w-36 py-2 font-mono uppercase" />
          <button type="submit" className="btn-ghost px-3 py-2 text-sm">
            Find
          </button>
        </form>
      </div>

      {searched && (
        <section aria-labelledby="found-title" className="space-y-3">
          <h2 id="found-title" className="font-display text-lg font-semibold">
            Search result
          </h2>
          {found && found.status !== "pending" && found.status !== "expired" ? (
            <ParcelList parcels={[found]} />
          ) : (
            <p className="text-sm text-mist-400">No paid parcel with the code {searched}.</p>
          )}
        </section>
      )}

      <section aria-labelledby="day-title" className="space-y-3">
        <h2 id="day-title" className="font-display text-lg font-semibold">
          On these buses ({onDay.length})
        </h2>
        {onDay.length ? <ParcelList parcels={onDay} /> : <EmptyState title="No parcels">No paid parcels on buses leaving this day.</EmptyState>}
      </section>

      <section aria-labelledby="waiting-title" className="space-y-3">
        <h2 id="waiting-title" className="font-display text-lg font-semibold">
          Waiting for collection ({waiting.length})
        </h2>
        {waiting.length ? <ParcelList parcels={waiting} /> : <p className="text-sm text-mist-400">Nothing waiting at the terminals.</p>}
      </section>
    </>
  );
}

function ParcelList({ parcels }: { parcels: Parcel[] }) {
  return (
    <ul className="space-y-2.5" data-testid="parcel-list">
      {parcels.map((p) => {
        const next = NEXT_STEP[p.status];
        return (
          <li key={p.id} className="card grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center" data-testid="parcel-row">
            <div className="min-w-0 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold">{p.code}</span>
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-mist-300">{PARCEL_STATUS_LABELS[p.status]}</span>
                {p.fragile && <span className="rounded-full border border-held/40 px-2 py-0.5 text-xs text-held">Fragile</span>}
              </p>
              <p className="mt-1 text-mist-300">
                {p.trip.origin} → {p.trip.destination}, {formatShortDate(p.trip.departureAt)} {formatTime(p.trip.departureAt)} · {PARCEL_BANDS[p.size].label}, {p.weightKg} kg
              </p>
              <p className="text-xs text-mist-400">
                {p.contents} · from {p.senderName} ({formatNigerianPhone(p.senderPhone)}) to {p.receiverName} ({formatNigerianPhone(p.receiverPhone)})
              </p>
            </div>
            {next && <ParcelStepForm key={`${p.id}-${next.status}`} parcelId={p.id} code={p.code} status={next.status} action={next.action} />}
          </li>
        );
      })}
    </ul>
  );
}
