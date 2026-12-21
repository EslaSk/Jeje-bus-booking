import { ArrowRightIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import type { Booking } from "@/lib/bookings";
import { formatNaira } from "@/lib/money";
import { formatNigerianPhone } from "@/lib/passenger";
import { calculateTotal } from "@/lib/pricing";
import { formatLongDate, formatTime } from "@/lib/time";

/** Route, departure, vehicle, each seat, and the total. Shared by the booking, payment, and confirmation pages. */
export function TripSummary({
  booking,
  title = "Trip summary",
  showContact = true,
  children,
}: {
  booking: Booking;
  title?: string;
  showContact?: boolean;
  children?: React.ReactNode;
}) {
  const { trip } = booking;
  const total = calculateTotal(booking.tickets.length, trip.pricePerSeatNgn);
  const paidAmount = booking.status === "paid" && booking.amountPaidNgn ? booking.amountPaidNgn : total.totalNgn;

  return (
    <aside aria-label={title} className="card p-5 lg:sticky lg:top-24">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 font-display text-xl font-semibold">
        {trip.origin}
        <ArrowRightIcon className="size-4 text-accent" aria-label="to" />
        {trip.destination}
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        <Row label="Departs">
          {formatTime(trip.departureAt)}, {formatLongDate(trip.departureAt)}
        </Row>
        <Row label="From">{trip.originTerminal}</Row>
        <Row label="Vehicle">
          <span className="inline-flex items-center gap-1.5">
            <VehicleGlyph slug={trip.vehicleTypeSlug} className="h-3.5 w-7 text-accent" />
            {trip.vehicleTypeName}
          </span>
        </Row>
        {showContact && booking.passengerName && <Row label="Passenger">{booking.passengerName}</Row>}
        {showContact && booking.phone && <Row label="Phone">{formatNigerianPhone(booking.phone)}</Row>}
        {showContact && booking.email && <Row label="Email">{booking.email}</Row>}
      </dl>

      <dl className="mt-4 space-y-1.5 border-t border-white/5 pt-4 text-sm" aria-label="Seats and price">
        {booking.tickets.map((t) => (
          <div key={t.ticketNumber} className="flex justify-between text-mist-300">
            <dt>Seat {t.seatNumber}</dt>
            <dd className="tabular-nums">{formatNaira(trip.pricePerSeatNgn)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between pt-1.5">
          <dt className="font-medium">{booking.status === "paid" ? "Total paid" : "Total"}</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums" data-testid="booking-total">
            {formatNaira(paidAmount)}
          </dd>
        </div>
      </dl>

      {children}
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-mist-400">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}
