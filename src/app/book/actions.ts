"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_MAX_AGE,
  addAccessEntry,
  getBooking,
  HOLD_COOKIE,
  HOLD_COOKIE_MAX_AGE,
  readAccessCookie,
  readHoldCookie,
} from "@/lib/bookings";
import { generateReferenceCode, generateTicketNumbers, normalizeReferenceCode } from "@/lib/codes";
import { getPassengerSession } from "@/lib/auth/passenger";
import { parseHoldError, type HoldError } from "@/lib/holds";
import { isValidEmail, normalizeNigerianPhone, validatePassenger, type PassengerErrors, type PassengerInput } from "@/lib/passenger";
import { parsePaymentSuccess, verifyPayment } from "@/lib/payments/verify";
import { calculateTotal } from "@/lib/pricing";
import { MAX_SEATS_PER_BOOKING } from "@/lib/seats";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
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
 *
 * Booking needs a passenger account. Signed-out visitors get
 * sign_in_required (the seat page then sends them to sign in and back with
 * the same seats); the database refuses them too.
 */
export async function holdSeats(tripId: string, seats: string[]): Promise<HoldSeatsResult> {
  const unique = [...new Set(seats)];
  if (!isUuid(tripId) || unique.length === 0 || unique.length > MAX_SEATS_PER_BOOKING || !unique.every((s) => SEAT.test(s))) {
    return { ok: false, error: { kind: "invalid", detail: "Choose between 1 and 6 seats." } };
  }

  const session = await getPassengerSession();
  if (session.status === "signed-out") return { ok: false, error: { kind: "sign_in_required" } };
  if (session.status === "no-profile") return { ok: false, error: { kind: "profile_incomplete" } };

  const replaceId = await readHoldCookie();
  // The signed-in client: create_hold links the booking to this passenger.
  const supabase = await createClient();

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

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

async function rememberBooking(reference: string, bookingId: string) {
  const store = await cookies();
  store.set(ACCESS_COOKIE, addAccessEntry(await readAccessCookie(), { reference, bookingId }), {
    ...COOKIE_BASE,
    maxAge: ACCESS_COOKIE_MAX_AGE,
  });
}

export type CompletePaymentResult =
  | { ok: true }
  | { ok: false; error: "expired" | "not_found" | "details_missing" | "not_verified" | "already_paid" | "unavailable" };

/**
 * Called by the checkout after the payment gateway reports back. Receives the
 * payment RESULT only (never card details). Only a verified success marks the
 * booking paid; anything else leaves the seats held.
 */
export async function completePayment(reference: string, paymentResult: unknown): Promise<CompletePaymentResult> {
  const bookingId = await readHoldCookie();
  const booking = bookingId ? await getBooking(bookingId) : null;
  if (!booking || booking.reference !== reference) return { ok: false, error: "not_found" };
  if (booking.status === "expired") return { ok: false, error: "expired" };

  const success = parsePaymentSuccess(paymentResult);
  if (!success) return { ok: false, error: "not_verified" };

  const amountNgn = calculateTotal(booking.tickets.length, booking.trip.pricePerSeatNgn).totalNgn;
  if (!(await verifyPayment(success, { bookingReference: booking.reference, amountNgn }))) {
    return { ok: false, error: "not_verified" };
  }

  let client;
  try {
    client = createServiceClient();
  } catch (e) {
    console.error((e as Error).message);
    return { ok: false, error: "unavailable" };
  }
  const { data, error } = await client.rpc("confirm_payment", {
    p_booking_id: booking.bookingId,
    p_amount_ngn: amountNgn,
    p_method: success.method,
    p_provider: success.provider,
    p_payment_reference: success.transactionRef,
  });
  if (error) {
    console.error("confirm_payment failed:", error.message);
    return { ok: false, error: "unavailable" };
  }

  const outcome = data as { ok: boolean; error?: string };
  if (!outcome.ok) {
    switch (outcome.error) {
      case "HOLD_EXPIRED":
        return { ok: false, error: "expired" };
      case "DETAILS_MISSING":
        return { ok: false, error: "details_missing" };
      case "ALREADY_PAID":
        return { ok: false, error: "already_paid" };
      case "AMOUNT_MISMATCH":
        return { ok: false, error: "not_verified" };
      default:
        return { ok: false, error: "not_found" };
    }
  }

  // The hold is over: keep access to the paid booking, forget the hold.
  await rememberBooking(booking.reference, booking.bookingId);
  (await cookies()).delete(HOLD_COOKIE);
  return { ok: true };
}

export type LookupState = {
  error?: string;
  values?: { reference: string; contact: string };
};

/** Find a paid booking from any device with its reference plus the email or phone used to book. */
export async function lookupBooking(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const rawReference = String(formData.get("reference") ?? "");
  const rawContact = String(formData.get("contact") ?? "").trim();
  const values = { reference: rawReference, contact: rawContact };

  const reference = normalizeReferenceCode(rawReference);
  if (!reference) return { error: "Enter your booking reference, for example JJ-4KQ9TX.", values };

  const contact = rawContact.includes("@")
    ? isValidEmail(rawContact)
      ? rawContact.toLowerCase()
      : null
    : normalizeNigerianPhone(rawContact);
  if (!contact) return { error: "Enter the email address or Nigerian phone number used to book.", values };

  const { data, error } = await createPublicClient().rpc("find_booking", { p_reference: reference, p_contact: contact });
  if (error) {
    console.error("find_booking failed:", error.message);
    return { error: "We couldn't search for bookings just now. Please try again.", values };
  }
  if (!data) {
    return { error: "We couldn't find a paid booking with that reference and email or phone.", values };
  }

  await rememberBooking(reference, data as string);
  redirect(`/bookings/${reference}`);
}
