import { describe, expect, it } from "vitest";
import { niceScale, parsePeriod, periodRange, periodTotals, type DailyStat } from "./dashboard";

const day = (d: string, over: Partial<DailyStat> = {}): DailyStat => ({
  day: d,
  bookingsPaid: 0,
  seatsSold: 0,
  cancellations: 0,
  revenueNgn: 0,
  ratings: 0,
  averageStars: null,
  ...over,
});

describe("periods", () => {
  it("defaults to a week and spans 7 or 30 days ending today", () => {
    expect(parsePeriod("month")).toBe("month");
    expect(parsePeriod("year")).toBe("week");
    expect(periodRange("week", "2026-12-27")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(periodRange("month", "2026-12-27")).toEqual({ from: "2026-11-28", to: "2026-12-27" });
  });
});

describe("periodTotals", () => {
  it("adds up days, weights the rating average, and finds the busiest day", () => {
    const t = periodTotals([
      day("2026-12-25", { bookingsPaid: 3, seatsSold: 5, revenueNgn: 50_000, ratings: 1, averageStars: 5 }),
      day("2026-12-26", { bookingsPaid: 4, seatsSold: 9, cancellations: 1, revenueNgn: 80_000, ratings: 3, averageStars: 4 }),
    ]);
    expect(t).toEqual({ bookingsPaid: 7, seatsSold: 14, cancellations: 1, revenueNgn: 130_000, ratings: 4, averageStars: 4.3, busiestDay: "2026-12-26" });
  });
  it("hides revenue when any day hides it (staff)", () => {
    expect(periodTotals([day("2026-12-25", { revenueNgn: null })]).revenueNgn).toBe(null);
    expect(periodTotals([day("2026-12-25")]).busiestDay).toBe(null);
  });
});

describe("niceScale", () => {
  it("rounds the top up to a friendly number", () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceScale(9)).toEqual({ max: 10, ticks: [0, 2.5, 5, 7.5, 10] });
    expect(niceScale(37)).toEqual({ max: 40, ticks: [0, 10, 20, 30, 40] });
    expect(niceScale(186_500).max).toBe(200_000);
    expect(niceScale(9, { whole: true })).toEqual({ max: 10, ticks: [0, 5, 10] });
    expect(niceScale(3, { whole: true })).toEqual({ max: 3, ticks: [0, 1, 2, 3] });
  });
});
