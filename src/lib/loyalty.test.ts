import { describe, expect, it } from "vitest";
import { computeLoyalty, levelFor, loyaltyYear, pointsFor } from "./loyalty";

const SIGNUP = "2026-01-01T09:00:00.000Z";
const day = (n: number) => new Date(Date.parse(SIGNUP) + n * 86_400_000);
const trip = (dayN: number, paidNgn: number) => ({ departedAt: day(dayN).toISOString(), paidNgn });

describe("pointsFor", () => {
  it("gives 1 point per ₦100, rounding down", () => {
    expect(pointsFor(0)).toBe(0);
    expect(pointsFor(99)).toBe(0);
    expect(pointsFor(100)).toBe(1);
    expect(pointsFor(18_550)).toBe(185);
  });
  it("rejects non-whole naira", () => {
    expect(() => pointsFor(10.5)).toThrow(RangeError);
    expect(() => pointsFor(-1)).toThrow(RangeError);
  });
});

describe("levelFor", () => {
  it("needs 5 trips before any discount", () => {
    expect(levelFor(4, 10_000).level).toBe("starter");
    expect(levelFor(5, 0).level).toBe("silver");
  });
  it("climbs by points after that, never above 20%", () => {
    expect(levelFor(5, 1499).percent).toBe(10);
    expect(levelFor(5, 1500).percent).toBe(15);
    expect(levelFor(5, 3000).percent).toBe(20);
    expect(levelFor(50, 1_000_000).percent).toBe(20);
  });
});

describe("loyaltyYear", () => {
  it("is 365 days from the sign-up date", () => {
    expect(loyaltyYear(SIGNUP, day(10)).start.toISOString()).toBe(SIGNUP);
    expect(loyaltyYear(SIGNUP, day(364)).end.toISOString()).toBe(day(365).toISOString());
    expect(loyaltyYear(SIGNUP, day(365)).start.toISOString()).toBe(day(365).toISOString());
    expect(loyaltyYear(SIGNUP, day(800)).start.toISOString()).toBe(day(730).toISOString());
  });
});

describe("computeLoyalty", () => {
  it("starts new passengers at Starter with 0%", () => {
    const s = computeLoyalty({ signupAt: SIGNUP, trips: [], now: day(1) });
    expect(s).toMatchObject({ level: "starter", percent: 0, points: 0, trips: 0 });
    expect(s.next).toMatchObject({ level: "silver", tripsNeeded: 5, progressPercent: 0 });
  });

  it("only counts trips that have departed", () => {
    const s = computeLoyalty({ signupAt: SIGNUP, trips: [trip(5, 20_000), trip(20, 20_000)], now: day(10) });
    expect(s.trips).toBe(1);
    expect(s.points).toBe(200);
  });

  it("reaches Silver after 5 trips and Gold at 1,500 points", () => {
    const five = [1, 2, 3, 4, 5].map((d) => trip(d, 10_000));
    expect(computeLoyalty({ signupAt: SIGNUP, trips: five, now: day(30) })).toMatchObject({
      level: "silver",
      percent: 10,
      points: 500,
    });
    const more = [...five, ...[6, 7, 8, 9, 10].map((d) => trip(d, 20_000))];
    const gold = computeLoyalty({ signupAt: SIGNUP, trips: more, now: day(30) });
    expect(gold).toMatchObject({ level: "gold", percent: 15, points: 1500 });
    expect(gold.next).toMatchObject({ level: "platinum", pointsNeeded: 1500, progressPercent: 0 });
  });

  it("drops Platinum back to Silver (10%) when the loyalty year ends", () => {
    const trips = Array.from({ length: 10 }, (_, i) => trip(i + 1, 30_000));
    expect(computeLoyalty({ signupAt: SIGNUP, trips, now: day(364) })).toMatchObject({ level: "platinum", percent: 20 });
    const next = computeLoyalty({ signupAt: SIGNUP, trips, now: day(366) });
    expect(next).toMatchObject({ level: "silver", percent: 10, points: 0, trips: 10, tripsThisYear: 0 });
    expect(next.yearEndsAt).toBe(day(730).toISOString());
  });

  it("has no next level at Platinum", () => {
    const trips = Array.from({ length: 6 }, (_, i) => trip(i + 1, 60_000));
    expect(computeLoyalty({ signupAt: SIGNUP, trips, now: day(40) }).next).toBeNull();
  });
});
