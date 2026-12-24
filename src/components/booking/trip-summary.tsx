import { ArrowRightIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import type { Booking } from "@/lib/bookings";
import { formatNaira } from "@/lib/money";
import { formatNigerianPhone } from "@/lib/passenger";
import { type BookingPrice, calculateBookingPrice } from "@/lib/pricing";
import { formatLongDate, formatTime } from "@/lib/time";

/** Route, departure, vehicle, each seat, and the total. Shared by the booking, payment, and confirmation pages. */
export function TripSummary({
  booking,
  title = "Trip summary",
  showContact = true,
  price,
  children,
}: {
  booking: Booking;
  /** The server's quote for a held booking. Paid bookings use the breakdown stored at payment. */
  price?: BookingPrice;
  title?: string;
  showContact?: boolean;
  children?: React.ReactNode;
}) {
  const { trip } = booking;
  const shown = price ?? storedPrice(booking);
  const paidAmount = booking.status === "paid" && booking.amountPaidNgn ? booking.amountPaidNgn : shown.totalNgn;
  const hasDiscount = shown.upgradeDiscountNgn > 0 || shown.discountNgn > 0;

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
        {hasDiscount && (
          <>
            <div className="flex justify-between border-t border-white/5 pt-1.5 text-mist-300">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatNaira(shown.subtotalNgn)}</dd>
            </div>
            {shown.upgradeDiscountNgn > 0 && (
              <div className="flex justify-between text-accent">
                <dt>Free upgrade (refer a friend)</dt>
                <dd className="tabular-nums" data-testid="upgrade-discount">
                  −{formatNaira(shown.upgradeDiscountNgn)}
                </dd>
              </div>
            )}
            {shown.discountNgn > 0 && (
              <div className="flex justify-between gap-3 text-accent">
                <dt>{discountLabel(shown, booking.promo?.code)}</dt>
                <dd className="tabular-nums" data-testid="discount">
                  −{formatNaira(shown.discountNgn)}
                </dd>
              </div>
            )}
          </>
        )}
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

/** The breakdown saved on a paid booking, or the plain price for older bookings and holds. */
function storedPrice(booking: Booking): BookingPrice {
  const plain = calculateBookingPrice({ seats: booking.tickets.length || booking.cancelledSeats.length, pricePerSeatNgn: booking.trip.pricePerSeatNgn });
  const p = booking.pricing;
  if (p.subtotalNgn === null) return plain;
  return {
    ...plain,
    subtotalNgn: p.subtotalNgn,
    upgradeDiscountNgn: p.upgradeDiscountNgn,
    loyaltyPercent: p.loyaltyPercent,
    promoPercent: p.promoPercent,
    discountPercent: Math.min(20, p.loyaltyPercent + p.promoPercent),
    discountNgn: p.discountNgn,
    totalNgn: p.subtotalNgn - p.upgradeDiscountNgn - p.discountNgn,
  };
}

function discountLabel(price: BookingPrice, promoCode: string | undefined): string {
  const parts: string[] = [];
  if (price.loyaltyPercent > 0) parts.push(`Loyalty ${price.loyaltyPercent}%`);
  if (price.promoPercent > 0) parts.push(`${promoCode ?? "Promo"} ${price.promoPercent}%`);
  const capped = price.loyaltyPercent + price.promoPercent > price.discountPercent;
  return parts.join(" + ") + (capped ? ` (capped at ${price.discountPercent}%)` : "");
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-mist-400">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}
