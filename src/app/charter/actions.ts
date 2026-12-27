"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import type { CompletePaymentResult } from "@/app/book/actions";
import { getPassengerSession, requirePassenger, siteOrigin } from "@/lib/auth/passenger";
import { charterErrorMessage, charterQuoteParams, parseCharterBook, parseCharterQuote } from "@/lib/charter/charters";
import { getCharter } from "@/lib/charter/data";
import { getActiveConcierge } from "@/lib/prestige/concierge";
import { generateCharterCode, normalizeCharterCode } from "@/lib/codes";
import { sendCharterEmail } from "@/lib/email/charter-emails";
import { parsePaymentSuccess, verifyPayment } from "@/lib/payments/verify";
import { calculateCharterPrice } from "@/lib/pricing";
import { createServiceClient } from "@/lib/supabase/service";
import { getRoutes } from "@/lib/trips";

/**
 * Jeje Charter. The price is worked out here with calculateCharterPrice and
 * handed to the database by the server only; nothing from the browser sets it.
 */

export type BookCharterState = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string> };

const typed = (formData: FormData) =>
  Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

export async function bookCharter(_prev: BookCharterState, formData: FormData): Promise<BookCharterState> {
  const values = typed(formData);
  const quote = parseCharterQuote(values);
  const profile = await requirePassenger(quote.ok ? `/charter/book?${charterQuoteParams(quote.value)}` : "/charter");
  if (!quote.ok) return { error: Object.values(quote.errors)[0] ?? "Check the trip details.", values };
  const book = parseCharterBook(values, { doorToDoor: quote.value.doorToDoor });
  if (!book.ok) return { fieldErrors: book.errors, values };

  const q = quote.value;
  const route = (await getRoutes()).find((r) => r.origin === q.from && r.destination === q.to);
  if (!route) return { error: charterErrorMessage("ROUTE_NOT_FOUND"), values };
  const concierge = q.vehicleTypeSlug === "prestige" && Boolean(await getActiveConcierge(profile.userId));
  const price = calculateCharterPrice({
    vehicleTypeSlug: q.vehicleTypeSlug,
    distanceKm: route.distanceKm,
    returnTrip: q.returnTrip,
    nights: q.nights,
    doorToDoor: q.doorToDoor,
    concierge,
  });

  let admin;
  try {
    admin = createServiceClient();
  } catch (e) {
    console.error((e as Error).message);
    return { error: "Jeje Charter isn't available just now. Please try again later.", values };
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCharterCode();
    const { error } = await admin.rpc("create_charter", {
      p_customer_id: profile.userId,
      p_code: code,
      p_vehicle_type_slug: q.vehicleTypeSlug,
      p_origin: q.from,
      p_destination: q.to,
      p_pickup_at: q.pickupAt,
      p_return_at: q.returnAt,
      p_nights: q.nights,
      p_passenger_count: q.passengers,
      p_pickup_point: book.value.pickupPoint,
      p_contact_name: book.value.contactName,
      p_contact_phone: book.value.contactPhone,
      p_notes: book.value.notes,
      p_price_ngn: price.totalNgn,
      p_door_to_door: q.doorToDoor,
      p_dropoff_point: book.value.dropoffPoint,
    });
    if (!error) redirect(`/charter/${code}/pay`);
    if (error.code === "23505") continue; // code clash: try a fresh one
    if (!/NO_VEHICLE|DOOR_TO_DOOR_PRESTIGE_ONLY|DROPOFF_REQUIRED|BAD_DATE|BAD_RETURN|TOO_MANY_PASSENGERS|TOO_MANY_PENDING|ROUTE_NOT_FOUND|NOT_CHARTERABLE|PROFILE_INCOMPLETE/.test(error.message)) {
      console.error("create_charter failed:", error.code, error.message);
    }
    return { error: charterErrorMessage(error.message), values };
  }
  return { error: charterErrorMessage(undefined), values };
}

/** Called by the checkout with the payment RESULT only (never card details). */
export async function completeCharterPayment(code: string, paymentResult: unknown): Promise<CompletePaymentResult> {
  const charterCode = normalizeCharterCode(code);
  const session = await getPassengerSession();
  if (!charterCode || session.status !== "passenger") return { ok: false, error: "not_found" };
  const charter = await getCharter(charterCode);
  if (!charter) return { ok: false, error: "not_found" };
  if (charter.status === "expired") return { ok: false, error: "expired" };
  if (charter.status !== "pending") return { ok: false, error: "already_paid" };

  const success = parsePaymentSuccess(paymentResult);
  if (!success) return { ok: false, error: "not_verified" };
  if (success.amountNgn !== charter.priceNgn) return { ok: false, error: "price_changed" };
  if (!(await verifyPayment(success, { bookingReference: charter.code, amountNgn: charter.priceNgn }))) return { ok: false, error: "not_verified" };

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const { data, error } = await admin.rpc("confirm_charter_payment", {
    p_charter_id: charter.id,
    p_amount_ngn: success.amountNgn,
    p_method: success.method,
    p_payment_reference: success.transactionRef,
  });
  if (error) {
    console.error("confirm_charter_payment failed:", error.message);
    return { ok: false, error: "unavailable" };
  }
  if (data === "expired") return { ok: false, error: "expired" };
  if (data === "price_changed") return { ok: false, error: "price_changed" };
  if (data !== "paid" && data !== "already_paid") return { ok: false, error: "not_found" };
  const origin = await siteOrigin();
  after(() => sendCharterEmail(charter.id, "confirmation", origin).catch((e) => console.error("charter email failed:", (e as Error).message)));
  return { ok: true };
}
