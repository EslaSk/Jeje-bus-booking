import { ClockIcon, UserIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import type { Booking } from "@/lib/bookings";
import { formatShortDate, formatTime } from "@/lib/time";
import { tripStatus } from "@/lib/trip-status";

const TONE = {
  ok: "border-accent/40 bg-accent/10 text-accent",
  warn: "border-held/50 bg-held/10 text-held",
  info: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  done: "border-white/15 bg-white/5 text-mist-300",
} as const;

/** Live status from the terminal, the arrival estimate, and who is driving. */
export function TripStatusCard({ booking }: { booking: Booking }) {
  const { trip } = booking;
  const status = tripStatus(trip.departureAt, trip.durationMinutes, trip.updates);
  const delayed = status.expectedDepartureAt !== new Date(trip.departureAt).toISOString();

  return (
    <section aria-labelledby="status-title" className="card grid gap-5 p-5 sm:grid-cols-3 sm:p-6" data-testid="trip-status">
      <div className="space-y-2">
        <h2 id="status-title" className="text-xs font-medium tracking-wider text-mist-400 uppercase">
          Trip status
        </h2>
        <p>
          <span className={`inline-flex rounded-full border px-3 py-1 text-sm font-semibold ${TONE[status.tone]}`} data-testid="trip-status-label">
            {status.label}
          </span>
        </p>
        {status.message && <p className="text-sm text-mist-200">{status.message}</p>}
        {status.updatedAt && (
          <p className="text-xs text-mist-500">
            Updated {formatTime(status.updatedAt)} {formatShortDate(status.updatedAt)}
          </p>
        )}
      </div>
      <div className="space-y-2 text-sm">
        <p className="flex items-center gap-2 text-xs font-medium tracking-wider text-mist-400 uppercase">
          <ClockIcon className="size-4" /> Times (Lagos)
        </p>
        <p>
          Departs{" "}
          <span className="font-semibold tabular-nums">{formatTime(status.expectedDepartureAt)}</span>
          {delayed && <span className="ml-1 text-mist-500 line-through tabular-nums">{formatTime(trip.departureAt)}</span>}
        </p>
        {status.expectedArrivalAt && (
          <p>
            Arrives about <span className="font-semibold tabular-nums">{formatTime(status.expectedArrivalAt)}</span>
            <span className="text-mist-500"> {formatShortDate(status.expectedArrivalAt)}</span>
          </p>
        )}
        <p className="text-xs text-mist-500">Arrival includes rest stops and can change with traffic.</p>
      </div>
      <div className="space-y-2 text-sm" data-testid="driver-card">
        <p className="flex items-center gap-2 text-xs font-medium tracking-wider text-mist-400 uppercase">
          <UserIcon className="size-4" /> Driver and vehicle
        </p>
        <p>
          {trip.driver ? (
            <>
              <span className="font-semibold">{trip.driver.firstName}</span>
              <span className="text-mist-400">, {trip.driver.yearsDriving} {trip.driver.yearsDriving === 1 ? "year" : "years"} driving</span>
            </>
          ) : (
            <span className="text-mist-400">Driver to be confirmed</span>
          )}
        </p>
        <p className="flex items-center gap-2">
          <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-4 w-8 text-accent" />
          <span>
            {trip.vehicleName} · <span className="font-mono text-xs">{trip.plateNumber}</span>
          </span>
        </p>
        <p className="text-xs text-mist-500">Check the plate before you board.</p>
      </div>
    </section>
  );
}
