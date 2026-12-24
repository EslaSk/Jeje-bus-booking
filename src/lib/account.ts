import type { AccountBooking } from "./bookings";
import { searchHref } from "./search";

export type AccountTrips = {
  /** Paid, not yet departed: soonest first. */
  upcoming: AccountBooking[];
  /** Paid and departed: most recent first. These are the trips taken. */
  past: AccountBooking[];
  cancelled: AccountBooking[];
  tripsTaken: number;
};

/** Splits the account's bookings into upcoming, past, and cancelled at `now`. */
export function splitAccountTrips(bookings: AccountBooking[], now: number | Date = Date.now()): AccountTrips {
  const t = typeof now === "number" ? now : now.getTime();
  const upcoming: AccountBooking[] = [];
  const past: AccountBooking[] = [];
  const cancelled: AccountBooking[] = [];
  for (const b of bookings) {
    if (b.status === "cancelled") cancelled.push(b);
    else if (b.status === "paid") (Date.parse(b.departureAt) > t ? upcoming : past).push(b);
  }
  upcoming.sort((a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt));
  past.sort((a, b) => Date.parse(b.departureAt) - Date.parse(a.departureAt));
  cancelled.sort((a, b) => Date.parse(b.departureAt) - Date.parse(a.departureAt));
  return { upcoming, past, cancelled, tripsTaken: past.length };
}

/** "Book again": the same route and vehicle type, searching from `date` (today in Lagos). */
export function rebookHref(booking: Pick<AccountBooking, "origin" | "destination" | "vehicleTypeSlug">, date: string): string {
  return searchHref({ from: booking.origin, to: booking.destination, date, vehicle: booking.vehicleTypeSlug });
}

/** The account's trips in the shape the loyalty rules need: paid bookings only (cancelled ones never count). */
export function loyaltyTrips(bookings: AccountBooking[]): { departedAt: string; paidNgn: number }[] {
  return bookings
    .filter((b) => b.status === "paid" && b.amountPaidNgn !== null)
    .map((b) => ({ departedAt: b.departureAt, paidNgn: b.amountPaidNgn ?? 0 }));
}
