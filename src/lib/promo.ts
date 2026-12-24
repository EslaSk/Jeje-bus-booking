/** Promo codes: 4 to 20 letters and numbers, matched without caring about case or spaces. */
const PROMO_PATTERN = /^[A-Z0-9]{4,20}$/;

export function normalizePromoCode(raw: string): string | null {
  const code = raw.replace(/[\s-]+/g, "").toUpperCase();
  return PROMO_PATTERN.test(code) ? code : null;
}

const MESSAGES: Record<string, string> = {
  UNKNOWN: "That promo code isn't valid. Check the spelling and try again.",
  NOT_STARTED: "That promo code hasn't started yet.",
  ENDED: "That promo code has ended.",
  USED_UP: "That promo code has been fully used.",
  ALREADY_USED: "You've already used that promo code on another booking.",
  NOT_HELD: "This booking is no longer on hold, so codes can't be added.",
};

export function promoErrorMessage(code: string): string {
  return MESSAGES[code] ?? "That promo code can't be used.";
}

export type PromoStatus = "live" | "scheduled" | "ended" | "used-up" | "off";

/** For the operator list: what a code is doing right now. */
export function promoStatus(
  promo: { active: boolean; startsAt: string; endsAt: string; uses: number; maxUses: number | null },
  now: Date,
): PromoStatus {
  if (!promo.active) return "off";
  if (promo.maxUses !== null && promo.uses >= promo.maxUses) return "used-up";
  if (Date.parse(promo.endsAt) <= now.getTime()) return "ended";
  if (Date.parse(promo.startsAt) > now.getTime()) return "scheduled";
  return "live";
}
