import Link from "next/link";
import { AlertIcon } from "@/components/icons";

/** Shown when a hold ran out, on the booking and payment pages. */
export function HoldExpired({ tripId }: { tripId: string }) {
  return (
    <section className="card mx-auto max-w-xl p-8 text-center" role="alert">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-held/15 text-held">
        <AlertIcon className="size-6" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-semibold">Time ran out</h1>
      <p className="mt-2 text-mist-300" data-testid="hold-expired">
        Your seat hold expired. Please select your seats again.
      </p>
      <p className="mt-1 text-sm text-mist-400">We&apos;ve released those seats so other passengers can book them.</p>
      <Link href={`/trips/${tripId}`} className="btn-primary mt-6">
        Select seats again
      </Link>
    </section>
  );
}

/** The booking isn't held on this device and hasn't been opened here before. */
export function NotOnThisDevice({ reference }: { reference?: string }) {
  return (
    <section className="card mx-auto max-w-xl p-8 text-center">
      <h1 className="font-display text-2xl font-semibold">We can&apos;t find this booking here</h1>
      <p className="mt-2 text-mist-300">
        Seat holds stay on the device that made them and end after 10 minutes. If you&apos;ve already paid, find your
        booking with its reference and the email or phone you used.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href={reference ? `/bookings?reference=${encodeURIComponent(reference)}` : "/bookings"} className="btn-primary">
          Find my booking
        </Link>
        <Link href="/" className="btn-ghost">
          Find a trip
        </Link>
      </div>
    </section>
  );
}

export function BookingSkeleton({ label = "Loading your booking…" }: { label?: string }) {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div className="skeleton h-4 w-28" />
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="skeleton h-4 w-48" />
          <div className="skeleton h-9 w-72 max-w-full" />
        </div>
        <div className="skeleton hidden h-16 w-44 sm:block" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <div className="skeleton h-72" />
          <div className="skeleton h-52" />
        </div>
        <div className="skeleton h-80" />
      </div>
    </div>
  );
}
