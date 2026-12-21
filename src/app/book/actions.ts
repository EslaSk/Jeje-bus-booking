"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HOLD_COOKIE, HOLD_COOKIE_MAX_AGE, readHoldCookie } from "@/lib/bookings";
import { generateReferenceCode, generateTicketNumbers } from "@/lib/codes";
import { parseHoldError, type HoldError } from "@/lib/holds";
import { validatePassenger, type PassengerErrors, type PassengerInput } from "@/lib/passenger";
import { MAX_SEATS_PER_BOOKING } from "@/lib/seats";
import { createPublicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/trips";

const SEAT = /^[1-9][0-9]?[A-Z]$/;
const CODE_ATTEMPTS = 3;

export type HoldSeatsResult =
  | { ok: true; reference: string }
  | { ok: false; error: Exclude<HoldError, { kind: "code_collision" | "hold_not_active" }> };

/**
 * Holds the chosen seats for 10 minutes. The database does the work in one
 * transaction; the unique (trip_id, seat_number) constraint decides who wins
 * a race. Any earlier hold on this device is released in the same transaction.
 */
export async function holdSeats(tripId: string, seats: string[]): Promise<HoldSeatsResult> {
  const unique = [...new Set(seats)];
  if (!isUuid(tripId) || unique.length === 0 || unique.length > MAX_SEATS_PER_BOOKING || !unique.every((s) => SEAT.test(s))) {
    return { ok: false, error: { kind: "invalid", detail: "Choose between 1 and 6 seats." } };
  }

  const replaceId = await readHoldCookie();
  const supabase = createPublicClient();

  for (let attempt = 1; attempt <= CODE_ATTEMPTS; attempt++) {
    const { data, error } = await supabase.rpc("create_hold", {
      p_trip_id: tripId,
      p_seats: unique,
      p_reference_code: generateReferenceCode(),
      p_ticket_numbers: generateTicketNumbers(unique.length),
      p_replace_booking_id: replaceId,
    });

    if (!error) {
      const hold = data as { booking_id: string; reference_code: string };
      (await cookies()).set(HOLD_COOKIE, hold.booking_id, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: HOLD_COOKIE_MAX_AGE,
      });
      return { ok: true, reference: hold.reference_code };
    }

    const parsed = parseHoldError(error.message);
    if (parsed.kind === "code_collision") continue; // astronomically rare: draw new codes and try again
    if (parsed.kind === "hold_not_active") break;
    if (parsed.kind === "unknown") console.error("create_hold failed:", error.message);
    return { ok: false, error: parsed };
  }
  return { ok: false, error: { kind: "unknown", detail: "Could not create a booking reference. Please try again." } };
}

export type SavePassengerResult =
  | { ok: true }
  | { ok: false; reason: "invalid"; errors: PassengerErrors }
  | { ok: false; reason: "expired" | "error" };

/** Saves name, phone, and email on the hold stored on this device. */
export async function savePassengerDetails(input: PassengerInput): Promise<SavePassengerResult> {
  const checked = validatePassenger({
    name: String(input?.name ?? ""),
    phone: String(input?.phone ?? ""),
    email: String(input?.email ?? ""),
  });
  if (!checked.ok) return { ok: false, reason: "invalid", errors: checked.errors };

  const bookingId = await readHoldCookie();
  if (!bookingId) return { ok: false, reason: "expired" };

  const { error } = await createPublicClient().rpc("set_passenger_details", {
    p_booking_id: bookingId,
    p_name: checked.value.name,
    p_phone: checked.value.phone,
    p_email: checked.value.email,
  });
  if (error) {
    const parsed = parseHoldError(error.message);
    if (parsed.kind === "hold_not_active") {
      refresh();
      return { ok: false, reason: "expired" };
    }
    console.error("set_passenger_details failed:", error.message);
    return { ok: false, reason: "error" };
  }
  refresh();
  return { ok: true };
}

/** Gives the seats back and returns to the seat map for that trip. */
export async function releaseHold(formData: FormData): Promise<void> {
  const tripId = String(formData.get("tripId") ?? "");
  const bookingId = await readHoldCookie();
  if (bookingId) {
    const { error } = await createPublicClient().rpc("release_hold", { p_booking_id: bookingId });
    if (error) console.error("release_hold failed:", error.message);
  }
  (await cookies()).delete(HOLD_COOKIE);
  redirect(isUuid(tripId) ? `/trips/${tripId}` : "/");
}
