import { describe, expect, it } from "vitest";
import { calculateBookingPrice, calculateTotal } from "./pricing";

describe("calculateTotal", () => {
  it("multiplies seats by the trip's price per seat", () => {
    expect(calculateTotal(1, 5000)).toEqual({ seats: 1, pricePerSeatNgn: 5000, totalNgn: 5000 });
    expect(calculateTotal(2, 18500).totalNgn).toBe(37000);
    expect(calculateTotal(3, 12000).totalNgn).toBe(36000);
    expect(calculateTotal(6, 24000).totalNgn).toBe(144000);
  });

  it("is zero when no seats are selected", () => {
    expect(calculateTotal(0, 8000).totalNgn).toBe(0);
  });

  it("only accepts whole numbers, because money is never a float", () => {
    expect(() => calculateTotal(2, 5000.5)).toThrow(RangeError);
    expect(() => calculateTotal(1.5, 5000)).toThrow(RangeError);
    expect(() => calculateTotal(-1, 5000)).toThrow(RangeError);
    expect(() => calculateTotal(1, 0)).toThrow(RangeError);
  });
});

describe("calculateBookingPrice", () => {
  it("is the plain total with no discounts", () => {
    expect(calculateBookingPrice({ seats: 2, pricePerSeatNgn: 18_500 })).toMatchObject({
      subtotalNgn: 37_000,
      discountNgn: 0,
      upgradeDiscountNgn: 0,
      totalNgn: 37_000,
    });
  });

  it("takes the loyalty percent off the whole booking", () => {
    const p = calculateBookingPrice({ seats: 3, pricePerSeatNgn: 12_000, loyaltyPercent: 15 });
    expect(p).toMatchObject({ subtotalNgn: 36_000, discountPercent: 15, discountNgn: 5_400, totalNgn: 30_600 });
  });

  it("caps loyalty plus promo at 20%", () => {
    const p = calculateBookingPrice({ seats: 1, pricePerSeatNgn: 10_000, loyaltyPercent: 15, promoPercent: 10 });
    expect(p).toMatchObject({ discountPercent: 20, discountNgn: 2_000, totalNgn: 8_000 });
  });

  it("rounds the discount down to whole naira", () => {
    const p = calculateBookingPrice({ seats: 1, pricePerSeatNgn: 18_555, loyaltyPercent: 10 });
    expect(p.discountNgn).toBe(1_855);
    expect(p.totalNgn).toBe(16_700);
    expect(Number.isInteger(p.totalNgn)).toBe(true);
  });

  it("charges one seat at the minibus fare for a free upgrade, then applies the percent", () => {
    const p = calculateBookingPrice({ seats: 2, pricePerSeatNgn: 30_000, upgradeSeatPriceNgn: 20_000, loyaltyPercent: 10 });
    expect(p).toMatchObject({ subtotalNgn: 60_000, upgradeDiscountNgn: 10_000, discountNgn: 5_000, totalNgn: 45_000 });
  });

  it("never makes an upgrade cost more", () => {
    const p = calculateBookingPrice({ seats: 1, pricePerSeatNgn: 15_000, upgradeSeatPriceNgn: 20_000 });
    expect(p.upgradeDiscountNgn).toBe(0);
    expect(p.totalNgn).toBe(15_000);
  });

  it("rejects bad percents and fares", () => {
    expect(() => calculateBookingPrice({ seats: 1, pricePerSeatNgn: 5000, loyaltyPercent: 2.5 })).toThrow(RangeError);
    expect(() => calculateBookingPrice({ seats: 1, pricePerSeatNgn: 5000, promoPercent: -5 })).toThrow(RangeError);
    expect(() => calculateBookingPrice({ seats: 1, pricePerSeatNgn: 5000, upgradeSeatPriceNgn: 0 })).toThrow(RangeError);
  });
});
