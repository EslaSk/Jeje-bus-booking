/**
 * Jeje Express rules that don't need the database: form checks, statuses,
 * and the tracking timeline. Prices come from calculateParcelPrice in
 * lib/pricing.ts (the only place they are worked out).
 */
import { normalizeNigerianPhone } from "../passenger";
import { PARCEL_BANDS, PARCEL_MAX_DECLARED_NGN, PARCEL_SIZES, type ParcelSize } from "../pricing";

export type ParcelStatus = "pending" | "paid" | "dropped_off" | "in_transit" | "arrived" | "collected" | "cancelled" | "expired";

export const PARCEL_STATUS_LABELS: Record<ParcelStatus, string> = {
  pending: "Awaiting payment",
  paid: "Booked: drop it off",
  dropped_off: "At the departure terminal",
  in_transit: "On the bus",
  arrived: "Ready to collect",
  collected: "Collected",
  cancelled: "Cancelled",
  expired: "Not paid in time",
};

/** The next step an operator can take, with its button text. */
export const NEXT_STEP: Partial<Record<ParcelStatus, { status: ParcelStatus; action: string }>> = {
  paid: { status: "dropped_off", action: "Received at the counter" },
  dropped_off: { status: "in_transit", action: "Loaded on the bus" },
  in_transit: { status: "arrived", action: "Arrived, ready to collect" },
  arrived: { status: "collected", action: "Hand over to the receiver" },
};

export type TimelineInput = {
  status: ParcelStatus;
  paidAt: string | null;
  droppedOffAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  collectedAt: string | null;
};

export type TimelineStep = { key: string; label: string; at: string | null; state: "done" | "current" | "todo" };

export function parcelTimeline(p: TimelineInput): TimelineStep[] {
  const steps: { key: string; label: string; at: string | null }[] = [
    { key: "paid", label: "Booked and paid", at: p.paidAt },
    { key: "dropped_off", label: "Dropped off at the terminal", at: p.droppedOffAt },
    { key: "in_transit", label: "On the bus", at: p.departedAt },
    { key: "arrived", label: "Arrived, ready to collect", at: p.arrivedAt },
    { key: "collected", label: "Collected by the receiver", at: p.collectedAt },
  ];
  const firstTodo = steps.findIndex((s) => !s.at);
  return steps.map((s, i) => ({ ...s, state: s.at ? "done" : i === firstTodo ? "current" : "todo" }));
}

export type QuoteInput = { from: string; to: string; size: ParcelSize; weightKg: number; fragile: boolean; declaredValueNgn: number };
export type QuoteField = "from" | "to" | "size" | "weightKg" | "declaredValueNgn";

const whole = (raw: unknown): number | null => {
  const s = String(raw ?? "").replace(/[,\s₦]/g, "");
  return /^\d+$/.test(s) ? Number(s) : null;
};

/** Reads the quote form (from the URL, so quotes are shareable). Missing fields are simply incomplete. */
export function parseQuote(params: Record<string, unknown>): { ok: true; value: QuoteInput } | { ok: false; errors: Partial<Record<QuoteField, string>>; touched: boolean } {
  const errors: Partial<Record<QuoteField, string>> = {};
  const from = String(params.from ?? "").trim();
  const to = String(params.to ?? "").trim();
  const size = String(params.size ?? "") as ParcelSize;
  const weightKg = whole(params.kg);
  const declaredRaw = String(params.value ?? "").trim();
  const declaredValueNgn = declaredRaw === "" ? 0 : whole(declaredRaw);
  const touched = Boolean(from || to || params.size || params.kg);

  if (!from) errors.from = "Choose where it leaves from.";
  if (!to) errors.to = "Choose where it's going.";
  else if (to.toLowerCase() === from.toLowerCase()) errors.to = "Choose a different city.";
  if (!(PARCEL_SIZES as readonly string[]).includes(size)) errors.size = "Choose a size.";
  else if (weightKg === null || weightKg < 1 || weightKg > PARCEL_BANDS[size].maxKg) {
    errors.weightKg = `A ${PARCEL_BANDS[size].label.toLowerCase()} parcel weighs 1 to ${PARCEL_BANDS[size].maxKg} kg (whole kg).`;
  }
  if (declaredValueNgn === null || declaredValueNgn > PARCEL_MAX_DECLARED_NGN) {
    errors.declaredValueNgn = `Declared value is whole naira, up to ₦${PARCEL_MAX_DECLARED_NGN.toLocaleString("en-NG")}.`;
  }
  if (Object.keys(errors).length) return { ok: false, errors, touched };
  return { ok: true, value: { from, to, size, weightKg: weightKg!, fragile: params.fragile === "1" || params.fragile === "on", declaredValueNgn: declaredValueNgn! } };
}

export type SendField = "contents" | "senderName" | "senderPhone" | "receiverName" | "receiverPhone" | "agree";
export type SendInput = { contents: string; senderName: string; senderPhone: string; receiverName: string; receiverPhone: string };

/** Things Jeje Express won't carry. Shown on the form; agreeing is required. */
export const PROHIBITED = [
  "Cash, cards, or jewellery",
  "Anything that can burn or explode (fuel, gas, fireworks)",
  "Weapons, drugs, or anything illegal",
  "Live animals, or food that goes off",
];

export function parseSend(input: Record<string, unknown>): { ok: true; value: SendInput } | { ok: false; errors: Partial<Record<SendField, string>> } {
  const errors: Partial<Record<SendField, string>> = {};
  const t = (k: string) => String(input[k] ?? "").trim().replace(/\s+/g, " ");
  const contents = t("contents");
  const senderName = t("senderName");
  const receiverName = t("receiverName");
  const senderPhone = normalizeNigerianPhone(t("senderPhone"));
  const receiverPhone = normalizeNigerianPhone(t("receiverPhone"));

  if (contents.length < 3 || contents.length > 200) errors.contents = "Say what's inside, for example \"2 pairs of shoes\".";
  if (senderName.length < 2 || senderName.length > 120) errors.senderName = "Enter your name.";
  if (!senderPhone) errors.senderPhone = "Enter a Nigerian mobile number.";
  if (receiverName.length < 2 || receiverName.length > 120) errors.receiverName = "Enter the receiver's name.";
  if (!receiverPhone) errors.receiverPhone = "Enter the receiver's Nigerian mobile number.";
  else if (receiverPhone === senderPhone && receiverName.toLowerCase() !== senderName.toLowerCase()) {
    // Allowed (sending to yourself), but only under your own name.
    errors.receiverPhone = "This is your number. Use the receiver's own number, or put your name as receiver.";
  }
  if (input.agree !== "on" && input.agree !== "true") errors.agree = "Confirm the parcel has none of the items listed.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { contents, senderName, senderPhone: senderPhone!, receiverName, receiverPhone: receiverPhone! } };
}

export function parcelErrorMessage(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("NO_PARCEL_SPACE")) return "That bus has no parcel space left. Pick another departure.";
  if (m.includes("DROP_OFF_CLOSED")) return "Drop-off for that bus has closed (2 hours before departure). Pick a later one.";
  if (m.includes("TOO_MANY_PENDING")) return "You have 3 unpaid parcels. Pay for or let one expire first.";
  if (m.includes("PROFILE_INCOMPLETE")) return "Finish your profile before sending parcels.";
  if (m.includes("TRIP_NOT_FOUND")) return "That departure no longer exists.";
  return "We couldn't book this parcel. Please try again.";
}
