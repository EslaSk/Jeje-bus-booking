import { describe, expect, it } from "vitest";
import { calculateBookingPrice, calculateCharterPrice, calculateParcelPrice, calculateTotal } from "./pricing";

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

describe("calculateParcelPrice", () => {
  it("adds the band base and a charge per started 100 km", () => {
    // Lagos to Ibadan, 130 km: 2 started hundreds
    expect(calculateParcelPrice({ size: "small", weightKg: 3, distanceKm: 130 })).toEqual({
      size: "small",
      baseNgn: 2_000,
      distanceNgn: 800,
      fragileNgn: 0,
      coverNgn: 0,
      totalNgn: 2_800,
    });
    expect(calculateParcelPrice({ size: "large", weightKg: 30, distanceKm: 760 }).totalNgn).toBe(6_000 + 8 * 1_200);
  });
  it("adds fragile handling and cover on the declared value", () => {
    const p = calculateParcelPrice({ size: "medium", weightKg: 10, distanceKm: 100, fragile: true, declaredValueNgn: 150_000 });
    expect(p).toMatchObject({ distanceNgn: 700, fragileNgn: 1_500, coverNgn: 2_250, totalNgn: 3_500 + 700 + 1_500 + 2_250 });
  });
  it("charges at least ₦300 cover and rounds cover up", () => {
    expect(calculateParcelPrice({ size: "small", weightKg: 1, distanceKm: 50, declaredValueNgn: 5_000 }).coverNgn).toBe(300);
    expect(calculateParcelPrice({ size: "small", weightKg: 1, distanceKm: 50, declaredValueNgn: 20_001 }).coverNgn).toBe(301);
  });
  it("refuses weights over the band, odd distances, and values over the cap", () => {
    expect(() => calculateParcelPrice({ size: "small", weightKg: 6, distanceKm: 100 })).toThrow(RangeError);
    expect(() => calculateParcelPrice({ size: "small", weightKg: 2.5, distanceKm: 100 })).toThrow(RangeError);
    expect(() => calculateParcelPrice({ size: "small", weightKg: 2, distanceKm: 0 })).toThrow(RangeError);
    expect(() => calculateParcelPrice({ size: "small", weightKg: 2, distanceKm: 100, declaredValueNgn: 500_001 })).toThrow(RangeError);
  });
});

describe("calculateCharterPrice", () => {
  it("charges per km on the outward leg", () => {
    // Lagos to Abuja, 760 km, minibus: 760 × 900
    expect(calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 760 })).toEqual({
      vehicleTypeSlug: "minibus",
      outwardNgn: 684_000,
      returnNgn: 0,
      nights: 0,
      waitingNgn: 0,
      doorToDoorNgn: 0,
      discountNgn: 0,
      totalNgn: 684_000,
    });
  });

  it("never charges less than the vehicle's minimum", () => {
    // Lagos to Ibadan, 130 km, coach: 130 × 2,200 = 286,000 < 350,000
    expect(calculateCharterPrice({ vehicleTypeSlug: "coach", distanceKm: 130 }).totalNgn).toBe(350_000);
  });

  it("adds 90% for the return leg and a charge per night waiting", () => {
    const p = calculateCharterPrice({ vehicleTypeSlug: "comfort", distanceKm: 130, returnTrip: true, nights: 2 });
    expect(p.outwardNgn).toBe(84_500);
    expect(p.returnNgn).toBe(76_100); // 76,050 rounded to the nearest ₦100
    expect(p.waitingNgn).toBe(70_000);
    expect(p.totalNgn).toBe(84_500 + 76_100 + 70_000);
    expect(Number.isInteger(p.totalNgn)).toBe(true);
  });

  it("rejects unknown vehicles, bad distances and impossible nights", () => {
    expect(() => calculateCharterPrice({ vehicleTypeSlug: "rocket", distanceKm: 100 })).toThrow(RangeError);
    expect(() => calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 0 })).toThrow(RangeError);
    expect(() => calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 100, nights: 1 })).toThrow(RangeError);
    expect(() => calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 100, returnTrip: true, nights: 8 })).toThrow(RangeError);
  });
});

describe("Prestige charter prices", () => {
  it("is about ₦350k Abuja to Lagos and ₦150k Lagos to Ibadan", () => {
    expect(calculateCharterPrice({ vehicleTypeSlug: "prestige", distanceKm: 760 }).totalNgn).toBe(348_200);
    expect(calculateCharterPrice({ vehicleTypeSlug: "prestige", distanceKm: 130 }).totalNgn).toBe(150_000);
  });
  it("adds door-to-door per leg, and only for Prestige", () => {
    const p = calculateCharterPrice({ vehicleTypeSlug: "prestige", distanceKm: 130, returnTrip: true, nights: 1, doorToDoor: true });
    expect(p.doorToDoorNgn).toBe(30_000);
    expect(p.totalNgn).toBe(150_000 + 135_000 + 60_000 + 30_000);
    expect(() => calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 130, doorToDoor: true })).toThrow(RangeError);
  });
  it("gives Concierge members 10% off Prestige only", () => {
    expect(calculateCharterPrice({ vehicleTypeSlug: "prestige", distanceKm: 760, concierge: true })).toMatchObject({ discountNgn: 34_800, totalNgn: 313_400 });
    expect(calculateCharterPrice({ vehicleTypeSlug: "minibus", distanceKm: 760, concierge: true }).discountNgn).toBe(0);
  });
});
