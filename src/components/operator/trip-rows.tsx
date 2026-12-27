import Link from "next/link";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { formatNaira } from "@/lib/money";
import type { OperatorTrip } from "@/lib/operator/data";
import { formatTime } from "@/lib/time";
import { OccupancyBar } from "./ui";

/** One row per trip. A grid that stacks on phones instead of a wide table. */
export function TripRows({ trips, highlight, showDate }: { trips: OperatorTrip[]; highlight?: string; showDate?: (iso: string) => string }) {
  return (
    <ul className="space-y-2.5" aria-label="Trips">
      {trips.map((trip) => (
        <li key={trip.tripId}>
          <Link
            href={`/operator/trips/${trip.tripId}`}
            className={`card grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 p-4 transition-colors hover:border-accent/40 sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)_8rem_7rem] ${
              trip.tripId === highlight ? "border-accent/60" : ""
            }`}
          >
            <div>
              <p className="font-display text-xl font-semibold tabular-nums">{formatTime(trip.departureAt)}</p>
              {showDate && <p className="text-xs text-mist-500">{showDate(trip.departureAt)}</p>}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">
                {trip.origin} → {trip.destination}
              </p>
              <p className="flex items-center gap-1.5 truncate text-xs text-mist-400">
                <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-3 w-6 shrink-0 text-accent" />
                {trip.vehicleName} · <span className="font-mono">{trip.plateNumber}</span>
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <OccupancyBar sold={trip.seatsSold} held={trip.seatsHeld} capacity={trip.seatCount} />
            </div>
            <p className="text-sm text-mist-300 tabular-nums sm:text-right">
              {formatNaira(trip.pricePerSeatNgn)}
              <span className="block text-xs text-mist-500">per seat</span>
            </p>
            <p className="text-right text-sm font-medium tabular-nums">
              {trip.revenueNgn !== null ? formatNaira(trip.revenueNgn) : `${trip.seatsSold} sold`}
              <span className="block text-xs font-normal text-mist-500">
                {trip.paidBookings} booking{trip.paidBookings === 1 ? "" : "s"}
              </span>
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
