import { describe, expect, it } from "vitest";
import { quoteRefund } from "./refunds";

const now = Date.parse("2026-12-24T08:00:00Z");
const hours = (h: number) => new Date(now + h * 3_600_000).toISOString();

describe("quoteRefund", () => {
  it("refunds everything 24 hours or more before departure", () => {
    expect(quoteRefund({ paidNgn: 28_000, departureAt: hours(24), now })).toEqual({
      cancellable: true,
      tier: "full",
      percent: 100,
      refundNgn: 28_000,
      feeNgn: 0,
      paidNgn: 28_000,
    });
    expect(quoteRefund({ paidNgn: 28_000, departureAt: hours(24 * 10), now })).toMatchObject({ percent: 100 });
  });

  it("refunds 80% from 2 to 24 hours before", () => {
    expect(quoteRefund({ paidNgn: 28_000, departureAt: hours(23.99), now })).toMatchObject({
      tier: "late",
      refundNgn: 22_400,
      feeNgn: 5_600,
    });
    expect(quoteRefund({ paidNgn: 28_000, departureAt: hours(2), now })).toMatchObject({ tier: "late" });
  });

  it("refunds 50% under 2 hours before, never nothing before departure", () => {
    expect(quoteRefund({ paidNgn: 14_000, departureAt: hours(1.99), now })).toMatchObject({
      tier: "last-minute",
      refundNgn: 7_000,
    });
    expect(quoteRefund({ paidNgn: 14_000, departureAt: new Date(now + 1000), now })).toMatchObject({ percent: 50 });
  });

  it("cannot cancel once the bus has left (no-show)", () => {
    expect(quoteRefund({ paidNgn: 14_000, departureAt: hours(0), now })).toEqual({ cancellable: false, reason: "departed" });
    expect(quoteRefund({ paidNgn: 14_000, departureAt: hours(-3), now })).toEqual({ cancellable: false, reason: "departed" });
  });

  it("keeps money in whole naira, rounding the refund down", () => {
    const q = quoteRefund({ paidNgn: 5_001, departureAt: hours(5), now });
    expect(q).toMatchObject({ refundNgn: 4_000, feeNgn: 1_001 });
    if (q.cancellable) expect(Number.isInteger(q.refundNgn) && q.refundNgn + q.feeNgn === 5_001).toBe(true);
    const half = quoteRefund({ paidNgn: 5_001, departureAt: hours(1), now });
    expect(half).toMatchObject({ refundNgn: 2_500, feeNgn: 2_501 });
  });

  it("refuses bookings with no payment", () => {
    expect(quoteRefund({ paidNgn: 0, departureAt: hours(30), now })).toEqual({ cancellable: false, reason: "not-paid" });
    expect(quoteRefund({ paidNgn: 10.5, departureAt: hours(30), now })).toEqual({ cancellable: false, reason: "not-paid" });
  });

  it("rejects an invalid departure time", () => {
    expect(() => quoteRefund({ paidNgn: 100, departureAt: "nope", now })).toThrow(RangeError);
  });
});
