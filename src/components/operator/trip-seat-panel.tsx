"use client";

import { useMemo, useState } from "react";
import { SeatMap } from "@/components/seat-map/seat-map";
import { SeatShape } from "@/components/seat-map/seat-shape";
import type { TripBooking } from "@/lib/operator/data";
import { formatNigerianPhone } from "@/lib/passenger";
import { listSeats, type OccupiedStatus, type SeatLayout } from "@/lib/seats";
import { formatTime } from "@/lib/time";

type Props = {
  layout: SeatLayout;
  hasToilet: boolean;
  occupied: { seatNumber: string; status: OccupiedStatus }[];
  bookings: TripBooking[];
  vehicleName: string;
  formattedPrice: string;
};

/**
 * The passenger seat map, reused read-only: pressing a seat shows who holds
 * or bought it instead of selecting it.
 */
export function TripSeatPanel({ layout, hasToilet, occupied, bookings, vehicleName, formattedPrice }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const occupiedMap = useMemo(() => new Map(occupied.map((o) => [o.seatNumber, o.status])), [occupied]);
  const bySeat = useMemo(() => {
    const map = new Map<string, { booking: TripBooking; ticketNumber: string }>();
    for (const booking of bookings) for (const t of booking.tickets) map.set(t.seatNumber, { booking, ticketNumber: t.ticketNumber });
    return map;
  }, [bookings]);

  const total = listSeats(layout).length;
  const held = occupied.filter((o) => o.status === "held").length;
  const sold = occupied.length - held;
  const pickedInfo = picked ? bySeat.get(picked) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <ul aria-label="Seat status" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {(
            [
              ["available", "Available", total - occupied.length],
              ["held", "Held (unpaid)", held],
              ["taken", "Sold", sold],
            ] as const
          ).map(([variant, label, count]) => (
            <li key={variant} className="flex items-center gap-2">
              <svg viewBox="-2 -2 56 62" className="h-6 w-5 shrink-0" aria-hidden="true">
                <SeatShape variant={variant} />
              </svg>
              <span className="text-mist-300">
                {label} <span className="text-mist-500 tabular-nums">({count})</span>
              </span>
            </li>
          ))}
        </ul>
        <SeatMap
          layout={layout}
          hasToilet={hasToilet}
          occupied={occupiedMap}
          selected={[]}
          formattedPrice={formattedPrice}
          vehicleName={vehicleName}
          onSeatPress={setPicked}
          inspect={{ pressedSeat: picked }}
        />
      </div>

      <section aria-live="polite" aria-label="Seat details" className="card h-fit p-5 lg:sticky lg:top-24">
        {!picked ? (
          <p className="text-sm text-mist-400">Choose a seat to see who booked it.</p>
        ) : !pickedInfo ? (
          <p className="text-sm text-mist-300">
            Seat <strong className="text-mist-100">{picked}</strong> is available.
          </p>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="font-display text-lg font-semibold">
              Seat {picked}{" "}
              <span className={pickedInfo.booking.status === "paid" ? "text-accent" : "text-held"}>
                · {pickedInfo.booking.status === "paid" ? "Sold" : "Held"}
              </span>
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-mist-500">Passenger</dt>
              <dd>{pickedInfo.booking.passengerName ?? "Not entered yet"}</dd>
              {pickedInfo.booking.phone && (
                <>
                  <dt className="text-mist-500">Phone</dt>
                  <dd className="tabular-nums">{formatNigerianPhone(pickedInfo.booking.phone)}</dd>
                </>
              )}
              <dt className="text-mist-500">Booking</dt>
              <dd className="font-mono">{pickedInfo.booking.referenceCode}</dd>
              <dt className="text-mist-500">Ticket</dt>
              <dd className="font-mono">{pickedInfo.ticketNumber}</dd>
              {pickedInfo.booking.status === "held" && pickedInfo.booking.expiresAt && (
                <>
                  <dt className="text-mist-500">Hold ends</dt>
                  <dd className="tabular-nums">{formatTime(pickedInfo.booking.expiresAt)}</dd>
                </>
              )}
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}
