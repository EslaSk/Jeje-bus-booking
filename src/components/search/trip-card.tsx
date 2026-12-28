import Link from "next/link";
import { ArrowRightIcon, SeatIcon, SnowflakeIcon, SparkIcon, ToiletIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { formatNaira } from "@/lib/money";
import { formatShortDate, formatTime } from "@/lib/time";
import { isLowAvailability } from "@/lib/trip-filters";
import type { TripListing } from "@/lib/types";

export function TripCard({ trip, index = 0 }: { trip: TripListing; index?: number }) {
  const soldOut = trip.seatsLeft === 0;
  const low = isLowAvailability(trip);
  const time = formatTime(trip.departureAt);
  const leftPct = Math.round((trip.seatsLeft / trip.seatCount) * 100);
  const headingId = `trip-${trip.tripId}`;

  return (
    <article
      aria-labelledby={headingId}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`card group relative overflow-hidden p-4 transition duration-300 motion-safe:animate-fade-up sm:p-5 ${
        soldOut ? "opacity-60" : "hover:border-accent/35 hover:shadow-[0_24px_48px_-28px_rgb(0_0_0/0.9),0_0_0_1px_rgb(214_178_94/0.15)] motion-safe:hover:-translate-y-0.5"
      }`}
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0 space-y-3">
          {/* time and stops */}
          <div className="flex items-baseline gap-3">
            <h3 id={headingId} className="font-display text-3xl font-semibold tracking-tight tabular-nums">
              <span className="sr-only">Departs </span>
              {time}
            </h3>
            <span className="text-sm text-mist-400">{formatShortDate(trip.departureAt)}</span>
          </div>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-mist-300">
            <span>{trip.originTerminal}</span>
            <ArrowRightIcon className="size-3.5 text-mist-500" />
            <span>{trip.destinationTerminal}</span>
            <span className="text-mist-500">· {trip.distanceKm.toLocaleString("en-NG")} km</span>
          </p>

          {/* vehicle and amenities */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pr-3 pl-2 text-sm font-medium">
              <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-4 w-8 text-accent" />
              {trip.vehicleTypeName}
            </span>
            {trip.amenities.map((a) => (
              <Amenity key={a} label={a} />
            ))}
            {trip.hasToilet && <Amenity label="On-board toilet" />}
          </div>

          {/* availability */}
          <div className="flex items-center gap-3">
            <div
              className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10"
              role="img"
              aria-label={`${trip.seatsLeft} of ${trip.seatCount} seats left`}
            >
              <div
                className={`h-full rounded-full ${soldOut ? "bg-mist-500" : low ? "bg-held" : "bg-accent"}`}
                style={{ width: `${leftPct}%` }}
              />
            </div>
            <span className={`text-sm ${soldOut ? "text-mist-400" : low ? "font-medium text-held" : "text-mist-300"}`}>
              {soldOut
                ? "Sold out"
                : low
                  ? `Only ${trip.seatsLeft} ${trip.seatsLeft === 1 ? "seat" : "seats"} left`
                  : `${trip.seatsLeft} of ${trip.seatCount} seats left`}
            </span>
          </div>
        </div>

        {/* price and action */}
        <div className="flex items-end justify-between gap-4 border-t border-white/5 pt-4 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
          <div className="sm:text-right">
            <p className="font-display text-2xl font-semibold tabular-nums">{formatNaira(trip.pricePerSeatNgn)}</p>
            <p className="text-xs text-mist-400">per seat</p>
          </div>
          {soldOut ? (
            <Link
              href={`/trips/${trip.tripId}/waitlist`}
              className="btn-ghost"
              aria-label={`Sold out. Join the waitlist for the ${time} ${trip.vehicleTypeName} to ${trip.destination}`}
            >
              Join waitlist
            </Link>
          ) : (
            <Link
              href={`/trips/${trip.tripId}`}
              className="btn-primary"
              aria-label={`Choose seats on the ${time} ${trip.vehicleTypeName} to ${trip.destination}`}
            >
              <SeatIcon className="size-4" />
              Choose seats
              <ArrowRightIcon className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function Amenity({ label }: { label: string }) {
  const lower = label.toLowerCase();
  const icon = lower.includes("air") ? (
    <SnowflakeIcon className="size-3.5" />
  ) : lower.includes("toilet") ? (
    <ToiletIcon className="size-3.5" />
  ) : (
    <SparkIcon className="size-3.5" />
  );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-xs text-mist-300">
      <span className="text-accent/80">{icon}</span>
      {label}
    </span>
  );
}

export function TripCardSkeleton() {
  return (
    <div className="card p-5" aria-hidden="true">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <div className="skeleton h-8 w-32" />
          <div className="skeleton h-4 w-64 max-w-full" />
          <div className="skeleton h-7 w-48" />
          <div className="skeleton h-3 w-40" />
        </div>
        <div className="flex items-end justify-between gap-3 sm:flex-col">
          <div className="skeleton h-8 w-24" />
          <div className="skeleton h-11 w-36" />
        </div>
      </div>
    </div>
  );
}
