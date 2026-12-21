import { cookies } from "next/headers";
import { cache } from "react";
import type { BookingStatus } from "./booking-status";
import { createPublicClient } from "./supabase/public";
import { isUuid } from "./trips";

/**
 * Seat holds and bookings, read through security-definer database functions.
 *
 * Passengers do not sign in. The booking id returned by create_hold works as
 * a private key to that booking: it lives only in an httpOnly cookie on the
 * passenger's device and is never put in a URL or shown on screen.
 */
export const HOLD_COOKIE = "jeje_hold";

/** Long enough to come back to the confirmation after paying; the hold itself still ends after 10 minutes. */
export const HOLD_COOKIE_MAX_AGE = 60 * 60 * 24;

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
