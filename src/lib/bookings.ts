import { cookies } from "next/headers";
import { cache } from "react";
import type { BookingStatus } from "./booking-status";
import { isReferenceCode } from "./codes";
import type { PaymentMethod } from "./payments/types";
import { createPublicClient } from "./supabase/public";
import { createClient } from "./supabase/server";
import { isUuid } from "./trips";

/**
 * Seat holds and bookings, read through security-definer database functions.
 *
 * The booking id returned by create_hold works as a private key to that
 * booking: it lives only in an httpOnly cookie on the passenger's device and is
 * never put in a URL or shown on screen. Signed-in passengers can also open
 * any booking on their own account (row-level security checks the owner).
 */
export const HOLD_COOKIE = "jeje_hold";

/** Long enough to come back to the confirmation after paying; the hold itself still ends after 10 minutes. */
export const HOLD_COOKIE_MAX_AGE = 60 * 60 * 24;

/**
 * Paid bookings this device may open again (after paying here, or after a
 * lookup with reference + email/phone). Value: "JJ-XXXXXX:<booking id>" pairs.
 */
export const ACCESS_COOKIE = "jeje_bookings";
export const ACCESS_COOKIE_MAX_AGE = 60 * 60 * 24 * 180;
const MAX_REMEMBERED = 10;

export type BookingTicket = { seatNumber: string; ticketNumber: string };

export type Booking = {
  bookingId: string;
  reference: string;
  status: BookingStatus;
  expiresAt: string | null;
  paidAt: string | null;
  passengerName: string | null;
  phone: string | null;
  email: string | null;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  amountPaidNgn: number | null;
  /** The passenger account that made it (null for older bookings). */
  passengerId: string | null;
  cancelledAt: string | null;
  refundNgn: number | null;
  /** Seats a cancelled booking had; its tickets are released. */
  cancelledSeats: string[];
  /** Price breakdown stored at payment (null subtotal: paid before discounts existed). */
  pricing: {
    subtotalNgn: number | null;
    loyaltyPercent: number;
    promoPercent: number;
    discountNgn: number;
    upgradeDiscountNgn: number;
  };
  /** The promo code applied to this booking, if any. */
  promo: { code: string; percent: number; description: string } | null;
  trip: {
    id: string;
    departureAt: string;
    pricePerSeatNgn: number;
    origin: string;
    originTerminal: string;
    destination: string;
    destinationTerminal: string;
    vehicleTypeSlug: string;
    vehicleTypeName: string;
    vehicleName: string;
    plateNumber: string;
  };
  tickets: BookingTicket[];
};

type BookingRow = {
  booking_id: string;
  reference_code: string;
  status: BookingStatus;
  expires_at: string | null;
  paid_at: string | null;
  passenger_name: string | null;
  phone: string | null;
  email: string | null;
  payment_method?: PaymentMethod | null;
  payment_reference?: string | null;
  amount_paid_ngn?: number | null;
  passenger_id?: string | null;
  cancelled_at?: string | null;
  refund_ngn?: number | null;
  cancelled_seats?: string[] | null;
  subtotal_ngn?: number | null;
  loyalty_percent?: number | null;
  promo_percent?: number | null;
  discount_ngn?: number | null;
  upgrade_discount_ngn?: number | null;
  promo?: { code: string; percent: number; description: string } | null;
  trip: {
    id: string;
    departure_at: string;
    price_per_seat_ngn: number;
    origin: string;
    origin_terminal: string;
    destination: string;
    destination_terminal: string;
    vehicle_type_slug: string;
    vehicle_type_name: string;
    vehicle_name: string;
    plate_number: string;
  };
  tickets: { seat_number: string; ticket_number: string }[];
};

export function toBooking(row: BookingRow): Booking {
  return {
    bookingId: row.booking_id,
    reference: row.reference_code,
    status: row.status,
    expiresAt: row.expires_at,
    paidAt: row.paid_at,
    passengerName: row.passenger_name,
    phone: row.phone,
    email: row.email,
    paymentMethod: row.payment_method ?? null,
    paymentReference: row.payment_reference ?? null,
    amountPaidNgn: row.amount_paid_ngn ?? null,
    passengerId: row.passenger_id ?? null,
    cancelledAt: row.cancelled_at ?? null,
    refundNgn: row.refund_ngn ?? null,
    cancelledSeats: row.cancelled_seats ?? [],
    pricing: {
      subtotalNgn: row.subtotal_ngn ?? null,
      loyaltyPercent: row.loyalty_percent ?? 0,
      promoPercent: row.promo_percent ?? 0,
      discountNgn: row.discount_ngn ?? 0,
      upgradeDiscountNgn: row.upgrade_discount_ngn ?? 0,
    },
    promo: row.promo ?? null,
    trip: {
      id: row.trip.id,
      departureAt: row.trip.departure_at,
      pricePerSeatNgn: row.trip.price_per_seat_ngn,
      origin: row.trip.origin,
      originTerminal: row.trip.origin_terminal,
      destination: row.trip.destination,
      destinationTerminal: row.trip.destination_terminal,
      vehicleTypeSlug: row.trip.vehicle_type_slug,
      vehicleTypeName: row.trip.vehicle_type_name,
      vehicleName: row.trip.vehicle_name,
      plateNumber: row.trip.plate_number,
    },
    tickets: row.tickets.map((t) => ({ seatNumber: t.seat_number, ticketNumber: t.ticket_number })),
  };
}

/** The booking id stored on this device, if any. */
export async function readHoldCookie(): Promise<string | null> {
  const value = (await cookies()).get(HOLD_COOKIE)?.value;
  return value && isUuid(value) ? value : null;
}

/** Reads a booking by id. Expires a run-out hold first, so the status is always current. */
export const getBooking = cache(async (bookingId: string): Promise<Booking | null> => {
  if (!isUuid(bookingId)) return null;
  const { data, error } = await createPublicClient().rpc("get_hold", { p_booking_id: bookingId });
  if (error) throw new Error(`Could not load your booking: ${error.message}`);
  return data ? toBooking(data as BookingRow) : null;
});

/** The booking held on this device, if it exists. */
export async function getDeviceBooking(): Promise<Booking | null> {
  const id = await readHoldCookie();
  return id ? getBooking(id) : null;
}

export type AccessEntry = { reference: string; bookingId: string };

export function parseAccessCookie(value: string | undefined): AccessEntry[] {
  if (!value) return [];
  return value
    .split(",")
    .map((pair) => {
      const [reference, bookingId] = pair.split(":");
      return { reference, bookingId };
    })
    .filter((e) => e.reference && e.bookingId && isReferenceCode(e.reference) && isUuid(e.bookingId))
    .slice(0, MAX_REMEMBERED);
}

/** Newest first, no duplicates, at most 10. */
export function addAccessEntry(entries: AccessEntry[], entry: AccessEntry): string {
  return [entry, ...entries.filter((e) => e.bookingId !== entry.bookingId)]
    .slice(0, MAX_REMEMBERED)
    .map((e) => `${e.reference}:${e.bookingId}`)
    .join(",");
}

export async function readAccessCookie(): Promise<AccessEntry[]> {
  return parseAccessCookie((await cookies()).get(ACCESS_COOKIE)?.value);
}

/**
 * The booking with this reference, if this device may see it: either it is
 * the device's current hold, or it was paid or looked up here before.
 */
export async function getAccessibleBooking(reference: string): Promise<Booking | null> {
  const fromAccess = (await readAccessCookie()).find((e) => e.reference === reference);
  const holdId = await readHoldCookie();
  const id = fromAccess?.bookingId ?? holdId;
  if (id) {
    const booking = await getBooking(id);
    if (booking && booking.reference === reference) return booking;
  }
  // Not on this device: it may still be on the signed-in passenger's account.
  const ownId = await findOwnBookingId(reference);
  return ownId ? getBooking(ownId) : null;
}

/** The id of a booking on the signed-in passenger's account (RLS: own bookings only). */
async function findOwnBookingId(reference: string): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("bookings")
    .select("id")
    .eq("reference_code", reference)
    .eq("passenger_id", user.id)
    .maybeSingle<{ id: string }>();
  if (error) {
    console.error("own booking lookup failed:", error.message);
    return null;
  }
  return data?.id ?? null;
}

export type AccountBooking = {
  bookingId: string;
  reference: string;
  status: BookingStatus;
  amountPaidNgn: number | null;
  refundNgn: number | null;
  seats: string[];
  departureAt: string;
  origin: string;
  destination: string;
  originTerminal: string;
  vehicleTypeSlug: string;
  vehicleTypeName: string;
};

type AccountRow = {
  id: string;
  reference_code: string;
  status: BookingStatus;
  amount_paid_ngn: number | null;
  refund_ngn: number | null;
  cancelled_seats: string[] | null;
  tickets: { seat_number: string }[];
  trips: {
    departure_at: string;
    routes: { origin: string; destination: string; origin_terminal: string };
    vehicles: { vehicle_types: { slug: string; name: string } };
  };
};

const seatOrder = (a: string, b: string) => parseInt(a) - parseInt(b) || a.localeCompare(b);

/** Paid and cancelled bookings on the signed-in passenger's account, newest departure first. */
export async function listAccountBookings(userId: string): Promise<AccountBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, reference_code, status, amount_paid_ngn, refund_ngn, cancelled_seats, tickets(seat_number), trips!inner(departure_at, routes!inner(origin, destination, origin_terminal), vehicles!inner(vehicle_types!inner(slug, name)))",
    )
    // RLS already limits passengers to their own rows; the filter also keeps an operator's own account page to their own trips.
    .eq("passenger_id", userId)
    .in("status", ["paid", "cancelled"])
    .limit(200)
    .returns<AccountRow[]>();
  if (error) throw new Error(`Could not load your trips: ${error.message}`);
  return (data ?? [])
    .map((r) => ({
      bookingId: r.id,
      reference: r.reference_code,
      status: r.status,
      amountPaidNgn: r.amount_paid_ngn,
      refundNgn: r.refund_ngn,
      seats: (r.status === "cancelled" ? (r.cancelled_seats ?? []) : r.tickets.map((t) => t.seat_number)).sort(seatOrder),
      departureAt: r.trips.departure_at,
      origin: r.trips.routes.origin,
      destination: r.trips.routes.destination,
      originTerminal: r.trips.routes.origin_terminal,
      vehicleTypeSlug: r.trips.vehicles.vehicle_types.slug,
      vehicleTypeName: r.trips.vehicles.vehicle_types.name,
    }))
    .sort((a, b) => Date.parse(b.departureAt) - Date.parse(a.departureAt));
}
