"use server";

import { redirect } from "next/navigation";
import type { CompletePaymentResult } from "@/app/book/actions";
import { getPassengerSession, requirePassenger } from "@/lib/auth/passenger";
import { generateConciergeCode, isConciergeCode } from "@/lib/codes";
import { parsePaymentSuccess, verifyPayment } from "@/lib/payments/verify";
import { getConciergeByCode } from "@/lib/prestige/concierge";
import { CONCIERGE_PRICE_NGN } from "@/lib/pricing";
import { createServiceClient } from "@/lib/supabase/service";

/** Jeje Concierge: a yearly membership at the server's price (mock payment). */

export async function joinConcierge(): Promise<void> {
  const profile = await requirePassenger("/prestige/concierge");
  let admin;
  try {
    admin = createServiceClient();
  } catch {
    redirect("/prestige/concierge?notice=unavailable");
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateConciergeCode();
    const { error } = await admin.rpc("create_concierge", { p_user_id: profile.userId, p_code: code, p_price_ngn: CONCIERGE_PRICE_NGN });
    if (!error) redirect(`/prestige/concierge/${code}/pay`);
    if (error.code === "23505") continue;
    if (error.message.includes("ALREADY_MEMBER")) redirect("/prestige/concierge?notice=member");
    console.error("create_concierge failed:", error.code, error.message);
    break;
  }
  redirect("/prestige/concierge?notice=unavailable");
}

/** Called by the checkout with the payment RESULT only (never card details). */
export async function completeConciergePayment(code: string, paymentResult: unknown): Promise<CompletePaymentResult> {
  const session = await getPassengerSession();
  if (!isConciergeCode(code) || session.status !== "passenger") return { ok: false, error: "not_found" };
  const membership = await getConciergeByCode(code);
  if (!membership) return { ok: false, error: "not_found" };
  if (membership.status === "expired") return { ok: false, error: "expired" };
  if (membership.status !== "pending") return { ok: false, error: "already_paid" };

  const success = parsePaymentSuccess(paymentResult);
  if (!success) return { ok: false, error: "not_verified" };
  if (success.amountNgn !== membership.priceNgn) return { ok: false, error: "price_changed" };
  if (!(await verifyPayment(success, { bookingReference: membership.code, amountNgn: membership.priceNgn }))) return { ok: false, error: "not_verified" };

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const { data, error } = await admin.rpc("confirm_concierge_payment", {
    p_membership_id: membership.id,
    p_amount_ngn: success.amountNgn,
    p_method: success.method,
    p_payment_reference: success.transactionRef,
  });
  if (error) {
    console.error("confirm_concierge_payment failed:", error.message);
    return { ok: false, error: "unavailable" };
  }
  if (data === "expired") return { ok: false, error: "expired" };
  if (data === "price_changed") return { ok: false, error: "price_changed" };
  if (data !== "paid" && data !== "already_paid") return { ok: false, error: "not_found" };
  return { ok: true };
}
