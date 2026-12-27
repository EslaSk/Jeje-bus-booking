/**
 * Jeje Charter rules that don't need the database: the quote and booking
 * forms, statuses, and error wording. Prices come from calculateCharterPrice
 * in lib/pricing.ts (the only place they are worked out).
 */
import { normalizeNigerianPhone } from "../passenger";
import { CHARTER_MAX_NIGHTS, CHARTER_RATES } from "../pricing";
import { addDays, daysBetween, isDateString, lagosDateString, lagosLocalToUtc } from "../time";

export type CharterStatus = "pending" | "paid" | "confirmed" | "completed" | "cancelled" | "expired";

export const CHARTER_STATUS_LABELS: Record<CharterStatus, string> = {
  pending: "Awaiting payment",
  paid: "Booked: assigning your vehicle",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Not paid in time",
};

/** Bookable 48 hours to 90 days ahead, picking up between 05:00 and 21:00 Lagos time. */
export const CHARTER_NOTICE_HOURS = 48;
export const CHARTER_MAX_DAYS_AHEAD = 90;
const EARLIEST = "05:00";
const LATEST = "21:00";

export const CHARTERABLE = Object.keys(CHARTER_RATES);

export type CharterQuote = {
  from: string;
  to: string;
  vehicleTypeSlug: string;
  date: string;
  time: string;
  pickupAt: string;
  returnTrip: boolean;
  returnDate: string | null;
  returnTime: string | null;
  returnAt: string | null;
  nights: number;
  passengers: number;
  /** Prestige only: pickup and drop-off at addresses. */
  doorToDoor: boolean;
};
export type CharterQuoteField = "from" | "to" | "type" | "date" | "time" | "back" | "backTime" | "pax" | "d2d";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads the quote form (from the URL, so quotes are shareable). Missing fields are simply incomplete. */
export function parseCharterQuote(
  params: Record<string, unknown>,
  now: Date = new Date(),
): { ok: true; value: CharterQuote } | { ok: false; errors: Partial<Record<CharterQuoteField, string>>; touched: boolean } {
  const s = (k: string) => String(params[k] ?? "").trim();
  const errors: Partial<Record<CharterQuoteField, string>> = {};
  const from = s("from");
  const to = s("to");
  const type = s("type");
  const date = s("date");
  const time = s("time");
  const returnTrip = s("trip") === "return";
  const back = s("back");
  const backTime = s("backTime");
  const paxRaw = s("pax");
  const doorToDoor = s("d2d") === "1";
  const touched = Boolean(from || to || type || date || paxRaw);

  if (!from) errors.from = "Choose where you're leaving from.";
  if (!to) errors.to = "Choose where you're going.";
  else if (to.toLowerCase() === from.toLowerCase()) errors.to = "Choose a different city.";
  if (!CHARTERABLE.includes(type)) errors.type = "Choose a vehicle.";
  else if (doorToDoor && type !== "prestige") errors.d2d = "Door-to-door is part of Jeje Prestige.";

  const today = lagosDateString(now);
  let pickupAt: string | null = null;
  if (!isDateString(date)) errors.date = "Choose a pickup date.";
  else if (daysBetween(today, date) > CHARTER_MAX_DAYS_AHEAD) errors.date = `Charters can be booked up to ${CHARTER_MAX_DAYS_AHEAD} days ahead.`;
  if (!TIME.test(time) || time < EARLIEST || time > LATEST) errors.time = `Pickup is between ${EARLIEST} and ${LATEST}.`;
  if (!errors.date && !errors.time) {
    pickupAt = lagosLocalToUtc(date, time);
    if (!pickupAt || Date.parse(pickupAt) < now.getTime() + CHARTER_NOTICE_HOURS * 3_600_000) {
      errors.date = `We need at least ${CHARTER_NOTICE_HOURS} hours' notice. The earliest pickup date is ${addDays(today, 2)}.`;
    }
  }

  let returnAt: string | null = null;
  let nights = 0;
  if (returnTrip) {
    if (!isDateString(back)) errors.back = "Choose a return date.";
    else if (isDateString(date) && (daysBetween(date, back) < 0 || daysBetween(date, back) > CHARTER_MAX_NIGHTS)) {
      errors.back = `The return is the same day or up to ${CHARTER_MAX_NIGHTS} days later.`;
    }
    if (!TIME.test(backTime) || backTime < EARLIEST || backTime > LATEST) errors.backTime = `Return pickup is between ${EARLIEST} and ${LATEST}.`;
    if (!errors.back && !errors.backTime && isDateString(date)) {
      returnAt = lagosLocalToUtc(back, backTime);
      nights = daysBetween(date, back);
      if (pickupAt && returnAt && Date.parse(returnAt) <= Date.parse(pickupAt)) errors.backTime = "The return has to be after the pickup.";
    }
  }

  const passengers = /^\d+$/.test(paxRaw) ? Number(paxRaw) : NaN;
  if (!Number.isSafeInteger(passengers) || passengers < 1 || passengers > 99) errors.pax = "How many people are travelling?";

  if (Object.keys(errors).length) return { ok: false, errors, touched };
  return {
    ok: true,
    value: {
      from,
      to,
      vehicleTypeSlug: type,
      date,
      time,
      pickupAt: pickupAt!,
      returnTrip,
      returnDate: returnTrip ? back : null,
      returnTime: returnTrip ? backTime : null,
      returnAt,
      nights,
      passengers,
      doorToDoor,
    },
  };
}

/** The quote as URL parameters (for links between the quote and booking pages). */
export function charterQuoteParams(q: CharterQuote): URLSearchParams {
  const p = new URLSearchParams({ from: q.from, to: q.to, type: q.vehicleTypeSlug, date: q.date, time: q.time, pax: String(q.passengers), trip: q.returnTrip ? "return" : "oneway" });
  if (q.doorToDoor) p.set("d2d", "1");
  if (q.returnTrip && q.returnDate && q.returnTime) {
    p.set("back", q.returnDate);
    p.set("backTime", q.returnTime);
  }
  return p;
}

export type CharterBookField = "pickupPoint" | "dropoffPoint" | "contactName" | "contactPhone" | "notes" | "agree";
export type CharterBookInput = { pickupPoint: string; dropoffPoint: string | null; contactName: string; contactPhone: string; notes: string | null };

export function parseCharterBook(input: Record<string, unknown>, { doorToDoor = false }: { doorToDoor?: boolean } = {}): { ok: true; value: CharterBookInput } | { ok: false; errors: Partial<Record<CharterBookField, string>> } {
  const errors: Partial<Record<CharterBookField, string>> = {};
  const t = (k: string) => String(input[k] ?? "").trim().replace(/[ \t]+/g, " ");
  const pickupPoint = t("pickupPoint");
  const contactName = t("contactName");
  const contactPhone = normalizeNigerianPhone(t("contactPhone"));
  const notes = t("notes");
  const dropoffPoint = t("dropoffPoint");
  if (pickupPoint.length < 3 || pickupPoint.length > 200) errors.pickupPoint = "Where should the driver pick you up?";
  if (doorToDoor && (dropoffPoint.length < 3 || dropoffPoint.length > 200)) errors.dropoffPoint = "Where should the driver drop you off?";
  if (contactName.length < 2 || contactName.length > 120) errors.contactName = "Enter the name of the person the driver should call.";
  if (!contactPhone) errors.contactPhone = "Enter a Nigerian mobile number.";
  if (notes.length > 500) errors.notes = "Keep notes under 500 characters.";
  if (input.agree !== "on" && input.agree !== "true") errors.agree = "Please accept the charter terms.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { pickupPoint, dropoffPoint: doorToDoor ? dropoffPoint : null, contactName, contactPhone: contactPhone!, notes: notes || null } };
}

export const CHARTER_TERMS = [
  "The vehicle and driver are yours for the trip you booked. Extra stops on the way are fine; detours over 30 km are agreed with the driver.",
  "No smoking, alcohol, or anything illegal on board. The driver follows FRSC speed and rest rules.",
  "Changes or cancellations: message us. Up to 72 hours before pickup you get a full refund (demo: no money moves).",
];

export function charterErrorMessage(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("NO_VEHICLE")) return "Every vehicle of that type is already hired for those dates. Try another vehicle or date.";
  if (m.includes("BAD_DATE")) return `Pickup has to be ${CHARTER_NOTICE_HOURS} hours to ${CHARTER_MAX_DAYS_AHEAD} days from now.`;
  if (m.includes("BAD_RETURN")) return "The return pickup has to leave time for the outward journey, within 8 days.";
  if (m.includes("TOO_MANY_PASSENGERS")) return "That vehicle doesn't have enough seats. Choose a bigger one.";
  if (m.includes("TOO_MANY_PENDING")) return "You have 2 unpaid charters. Pay for or let one expire first.";
  if (m.includes("ROUTE_NOT_FOUND")) return "We don't run this route yet.";
  if (m.includes("DOOR_TO_DOOR_PRESTIGE_ONLY")) return "Door-to-door is part of Jeje Prestige.";
  if (m.includes("DROPOFF_REQUIRED")) return "Add the drop-off address.";
  if (m.includes("NOT_CHARTERABLE")) return "That vehicle can't be hired.";
  if (m.includes("PROFILE_INCOMPLETE")) return "Finish your profile before hiring a vehicle.";
  return "We couldn't book this charter. Please try again.";
}
