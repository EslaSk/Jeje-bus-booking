/**
 * Booking status rules. The database trigger bookings_check_status_change
 * enforces the same transitions; this copy lets the UI decide what to show.
 *
 *   held ──payment succeeded──▶ paid
 *     └───hold ran out / released──▶ expired
 *   paid ──passenger cancelled (mock refund)──▶ cancelled
 *
 * expired and cancelled are final.
 */
export type BookingStatus = "held" | "paid" | "expired" | "cancelled";

const ALLOWED: Record<BookingStatus, readonly BookingStatus[]> = {
  held: ["paid", "expired"],
  paid: ["cancelled"],
  expired: [],
  cancelled: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED[from].includes(to);
}

/**
 * The status a booking really has at `now`. A held booking past its expiry is
 * expired even if no sweep has updated the row yet.
 */
export function effectiveStatus(
  status: BookingStatus,
  expiresAt: string | null,
  now: number | Date = Date.now(),
): BookingStatus {
  if (status !== "held") return status;
  if (!expiresAt) return "expired";
  const current = typeof now === "number" ? now : now.getTime();
  return Date.parse(expiresAt) > current ? "held" : "expired";
}

export function isFinal(status: BookingStatus): boolean {
  return ALLOWED[status].length === 0;
}
