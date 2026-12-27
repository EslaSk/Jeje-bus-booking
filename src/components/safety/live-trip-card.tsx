import { mapLink, minutesAgo, tripProgress, type LiveTrip } from "@/lib/trip-live";
import { formatLongDate, formatTime } from "@/lib/time";
import { AutoRefresh } from "./auto-refresh";

/** Where the bus is: progress along the route, arrival estimate, last reported position, and the plate to look for. */
export function LiveTripCard({ trip, now, title = "Where's my bus?" }: { trip: LiveTrip; now: Date; title?: string }) {
  const progress = tripProgress(trip, now);
  const percent = progress.phase === "before" ? 0 : progress.phase === "arrived" ? 100 : progress.percent;
  const status =
    progress.phase === "before"
      ? `Leaves ${trip.originTerminal} at ${formatTime(progress.leavesAt)}${trip.delayMinutes ? ` (${trip.delayMinutes} min late)` : ""}`
      : progress.phase === "on_road"
        ? `On the road, about ${progress.percent}% of the way. Arrives around ${formatTime(progress.arrivesAt)}.`
        : `Arrived at ${trip.destinationTerminal} around ${formatTime(progress.arrivedAt)}.`;

  return (
    <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="live-title" data-testid="live-trip">
      <AutoRefresh seconds={60} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="live-title" className="font-display text-lg font-semibold">
          {title}
        </h2>
        <p className="text-xs text-mist-500">Updates every minute</p>
      </div>
      <div>
        <div className="flex justify-between text-xs text-mist-400">
          <span>{trip.origin}</span>
          <span>{trip.destination}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Journey progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={status}
          className="relative mt-1.5 h-2 rounded-full bg-white/10"
        >
          <div className="h-2 rounded-full bg-accent transition-[width] duration-700" style={{ width: `${percent}%` }} />
          <span
            aria-hidden="true"
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-950 bg-accent shadow-glow-sm"
            style={{ left: `${percent}%` }}
          />
        </div>
        <p className="mt-3 text-sm" data-testid="live-status">
          {status}
        </p>
      </div>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-mist-400">Bus</dt>
        <dd>
          {trip.vehicleName}, plate <span className="font-mono">{trip.plateNumber}</span>
        </dd>
        {trip.driverFirstName && (
          <>
            <dt className="text-mist-400">Driver</dt>
            <dd>{trip.driverFirstName}</dd>
          </>
        )}
        <dt className="text-mist-400">Last seen</dt>
        <dd>
          {trip.position ? (
            <a href={mapLink(trip.position.lat, trip.position.lng)} target="_blank" rel="noreferrer" className="text-accent underline-offset-4 hover:underline">
              On the map, {minutesAgo(trip.position.recordedAt, now)}
            </a>
          ) : (
            <span className="text-mist-400">No live position from the crew yet</span>
          )}
        </dd>
        <dt className="text-mist-400">Departs</dt>
        <dd>
          {formatLongDate(trip.departureAt)}, {formatTime(trip.departureAt)}
        </dd>
      </dl>
    </section>
  );
}
