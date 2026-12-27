"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import type { CompletePaymentResult } from "@/app/book/actions";
import { getPassengerSession, requirePassenger, siteOrigin } from "@/lib/auth/passenger";
import { generateCollectionCode, generateParcelCode, normalizeParcelCode } from "@/lib/codes";
import { sendParcelEmail } from "@/lib/email/parcel-emails";
import { getParcel, getParcelTrips } from "@/lib/express/data";
import { parcelErrorMessage, parseQuote, parseSend } from "@/lib/express/parcels";
import { parsePaymentSuccess, verifyPayment } from "@/lib/payments/verify";
import { calculateParcelPrice } from "@/lib/pricing";
import { createPublicClient } from "@/lib/supabase/public";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/trips";

/**
 * Jeje Express. The price is worked out here with calculateParcelPrice and
 * handed to the database by the server only; nothing from the browser sets it.
 */

export type SendParcelState = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string> };

const typed = (formData: FormData) =>
  Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

export async function sendParcel(_prev: SendParcelState, formData: FormData): Promise<SendParcelState> {
  const values = typed(formData);
  const tripId = values.trip ?? "";
  const profile = await requirePassenger(`/express/send?${new URLSearchParams({ trip: tripId, size: values.size ?? "", kg: values.kg ?? "" })}`);
  if (!isUuid(tripId)) return { error: "Choose a departure first.", values };

  // The trip's route, then the live departure list (drop-off window and space).
  const { data: trip } = await createPublicClient()
    .from("trips")
    .select("id, routes!inner(origin, destination)")
    .eq("id", tripId)
    .maybeSingle<{ id: string; routes: { origin: string; destination: string } }>();
  if (!trip) return { error: parcelErrorMessage("TRIP_NOT_FOUND"), values };
  const quote = parseQuote({ ...values, from: trip.routes.origin, to: trip.routes.destination });
  if (!quote.ok) return { error: Object.values(quote.errors)[0] ?? "Check the parcel details.", values };
  const send = parseSend(values);
  if (!send.ok) return { fieldErrors: send.errors, values };
  const listing = (await getParcelTrips(trip.routes.origin, trip.routes.destination, 30)).find((t) => t.tripId === tripId);
  if (!listing) return { error: parcelErrorMessage("DROP_OFF_CLOSED"), values };

  const price = calculateParcelPrice({
    size: quote.value.size,
    weightKg: quote.value.weightKg,
    distanceKm: listing.distanceKm,
    fragile: quote.value.fragile,
    declaredValueNgn: quote.value.declaredValueNgn,
  });

  let admin;
  try {
    admin = createServiceClient();
  } catch (e) {
    console.error((e as Error).message);
    return { error: "Jeje Express isn't available just now. Please try again later.", values };
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateParcelCode();
    const { error } = await admin.rpc("create_parcel", {
      p_sender_id: profile.userId,
      p_trip_id: tripId,
      p_code: code,
      p_size: quote.value.size,
      p_weight_kg: quote.value.weightKg,
      p_fragile: quote.value.fragile,
      p_declared_value_ngn: quote.value.declaredValueNgn,
      p_contents: send.value.contents,
      p_sender_name: send.value.senderName,
      p_sender_phone: send.value.senderPhone,
      p_receiver_name: send.value.receiverName,
      p_receiver_phone: send.value.receiverPhone,
      p_price_ngn: price.totalNgn,
      p_cover_ngn: price.coverNgn,
      p_collection_code: generateCollectionCode(),
    });
    if (!error) redirect(`/express/parcels/${code}/pay`);
    if (error.code === "23505") continue; // code clash: try a fresh one
    if (!/NO_PARCEL_SPACE|DROP_OFF_CLOSED|TOO_MANY_PENDING|PROFILE_INCOMPLETE|TRIP_NOT_FOUND/.test(error.message)) {
      console.error("create_parcel failed:", error.code, error.message);
    }
    return { error: parcelErrorMessage(error.message), values };
  }
  return { error: parcelErrorMessage(undefined), values };
}

/** Called by the checkout with the payment RESULT only (never card details). */
export async function completeParcelPayment(code: string, paymentResult: unknown): Promise<CompletePaymentResult> {
  const parcelCode = normalizeParcelCode(code);
  const session = await getPassengerSession();
  if (!parcelCode || session.status !== "passenger") return { ok: false, error: "not_found" };
  const parcel = await getParcel(parcelCode);
  if (!parcel) return { ok: false, error: "not_found" };
  if (parcel.status === "expired") return { ok: false, error: "expired" };
  if (parcel.status !== "pending") return { ok: false, error: "already_paid" };

  const success = parsePaymentSuccess(paymentResult);
  if (!success) return { ok: false, error: "not_verified" };
  if (success.amountNgn !== parcel.priceNgn) return { ok: false, error: "price_changed" };
  if (!(await verifyPayment(success, { bookingReference: parcel.code, amountNgn: parcel.priceNgn }))) return { ok: false, error: "not_verified" };

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const { data, error } = await admin.rpc("confirm_parcel_payment", {
    p_parcel_id: parcel.id,
    p_amount_ngn: success.amountNgn,
    p_method: success.method,
    p_payment_reference: success.transactionRef,
  });
  if (error) {
    console.error("confirm_parcel_payment failed:", error.message);
    return { ok: false, error: "unavailable" };
  }
  if (data === "expired") return { ok: false, error: "expired" };
  if (data === "price_changed") return { ok: false, error: "price_changed" };
  if (data !== "paid" && data !== "already_paid") return { ok: false, error: "not_found" };
  const origin = await siteOrigin();
  after(() => sendParcelEmail(parcel.id, "confirmation", origin).catch((e) => console.error("parcel email failed:", (e as Error).message)));
  return { ok: true };
}
