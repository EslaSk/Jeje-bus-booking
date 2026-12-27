import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ParcelTimeline } from "@/components/express/parcel-timeline";
import { normalizeParcelCode } from "@/lib/codes";
import { trackParcel } from "@/lib/express/data";
import { PARCEL_STATUS_LABELS } from "@/lib/express/parcels";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Track a parcel", description: "Track a Jeje Express parcel with its JX code." };

export default function TrackPage(props: PageProps<"/express/track">) {
  return (
    <main id="main" className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Track a parcel</h1>
        <p className="text-mist-400">Enter the JX code from the sender. We only show where the parcel is, never names or numbers.</p>
      </header>
      <Suspense fallback={<div className="skeleton h-40" />}>
        <Tracker searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Tracker({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).code;
  const entered = typeof raw === "string" ? raw.trim() : "";
  const code = entered ? normalizeParcelCode(entered) : null;
  const parcel = code ? await trackParcel(code) : null;

  return (
    <>
      <form action="/express/track" className="card flex flex-col gap-3 p-4 sm:flex-row" role="search">
        <label htmlFor="track-code" className="sr-only">
          Parcel code
        </label>
        <input id="track-code" name="code" defaultValue={entered} placeholder="JX-XXXXXX" autoCapitalize="characters" className="field flex-1 font-mono uppercase" required />
        <button className="btn-primary">Track</button>
      </form>
      {entered && !parcel && (
        <p role="alert" className="text-sm text-danger">
          We couldn&apos;t find a parcel with that code. Check it and try again.
        </p>
      )}
      {parcel && (
        <section className="card space-y-4 p-5" aria-labelledby="tracked-title" data-testid="tracked-parcel">
          <div>
            <p className="font-mono text-sm text-mist-400">{parcel.code}</p>
            <h2 id="tracked-title" className="font-display text-xl font-semibold">
              {parcel.origin} → {parcel.destination}
            </h2>
            <p className="text-sm text-mist-400">
              On the {formatTime(parcel.departureAt)} bus, {formatLongDate(parcel.departureAt)} · {PARCEL_STATUS_LABELS[parcel.status]}
            </p>
          </div>
          <ParcelTimeline parcel={parcel} />
          {parcel.status === "arrived" && (
            <p className="rounded-2xl bg-accent/10 px-3 py-2 text-sm">
              Ready at {parcel.destinationTerminal}. Bring the 4-digit collection code and a photo ID (receiver&apos;s phone ends …{parcel.receiverPhoneLast3}).
            </p>
          )}
        </section>
      )}
      <p className="text-sm">
        <Link href="/express" className="text-accent underline-offset-4 hover:underline">
          Send a parcel →
        </Link>
      </p>
    </>
  );
}
