/**
 * Refund rules for a passenger cancelling a paid booking. This is the only
 * place the percentages live; the database only checks that a refund is
 * between 0 and what was paid.
 *
 * Nigerian consumer law (FCCPA 2018 s.120) lets an operator keep only a
 * reasonable charge when an advance booking is cancelled, judged by how much
 * notice was given and the chance of reselling the seat, and a court has
 * struck down a bus company's "no refund" policy. So there is always a refund
 * before departure:
 *
 *   24 hours or more before departure   100%
 *   2 hours up to 24 hours before        80%
 *   under 2 hours before                 50%
 *   after departure (no-show)            cannot cancel, no refund
 *
 * Money is whole naira. The refund is rounded down, so Jeje never refunds
 * more than the percentage. No real money moves: refunds are mock, back to
 * the original payment method.
 */

const HOUR_MS = 60 * 60 * 1000;

export type RefundTier = "full" | "late" | "last-minute";

export const REFUND_TIERS: readonly { tier: RefundTier; minHoursBefore: number; percent: number; label: string }[] = [
  { tier: "full", minHoursBefore: 24, percent: 100, label: "24 hours or more before departure" },
  { tier: "late", minHoursBefore: 2, percent: 80, label: "2 to 24 hours before departure" },
  { tier: "last-minute", minHoursBefore: 0, percent: 50, label: "Less than 2 hours before departure" },
];

export type RefundQuote =
  | { cancellable: true; tier: RefundTier; percent: number; refundNgn: number; feeNgn: number; paidNgn: number }
  | { cancellable: false; reason: "departed" | "not-paid" };

export function quoteRefund(input: {
  paidNgn: number;
  departureAt: string | Date;
  now?: number | Date;
}): RefundQuote {
  const { paidNgn } = input;
  if (!Number.isInteger(paidNgn) || paidNgn <= 0) return { cancellable: false, reason: "not-paid" };

  const departure = typeof input.departureAt === "string" ? Date.parse(input.departureAt) : input.departureAt.getTime();
  if (Number.isNaN(departure)) throw new RangeError("departureAt is not a valid time");
  const now = input.now === undefined ? Date.now() : typeof input.now === "number" ? input.now : input.now.getTime();

  const msBefore = departure - now;
  if (msBefore <= 0) return { cancellable: false, reason: "departed" };

  const hoursBefore = msBefore / HOUR_MS;
  const { tier, percent } = REFUND_TIERS.find((t) => hoursBefore >= t.minHoursBefore)!;
  // Integer arithmetic only: never a float for money.
  const refundNgn = Math.floor((paidNgn * percent) / 100);
  return { cancellable: true, tier, percent, refundNgn, feeNgn: paidNgn - refundNgn, paidNgn };
}
