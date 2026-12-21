import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatLongDate,
  formatShortDate,
  formatTime,
  isDateString,
  lagosDateString,
  lagosLocalToUtc,
  partOfDay,
  utcToLagosInputs,
} from "./time";

describe("Lagos time helpers", () => {
  it("shows departure times on the Lagos clock (UTC+1), 24-hour", () => {
    expect(formatTime("2026-12-22T05:00:00Z")).toBe("06:00");
    expect(formatTime("2026-12-22T17:00:00Z")).toBe("18:00");
  });

  it("uses the Lagos calendar day, not the UTC one", () => {
    // 23:30 UTC on the 21st is already 00:30 on the 22nd in Lagos
    expect(lagosDateString(new Date("2026-12-21T23:30:00Z"))).toBe("2026-12-22");
    expect(formatShortDate("2026-12-21T23:30:00Z")).toBe("Tue, 22 Dec");
  });

  it("formats YYYY-MM-DD strings without shifting the day", () => {
    expect(formatShortDate("2026-12-22")).toBe("Tue, 22 Dec");
    expect(formatLongDate("2026-12-22")).toBe("Tuesday, 22 December 2026");
  });

  it("validates date strings", () => {
    expect(isDateString("2026-12-22")).toBe(true);
    expect(isDateString("2026-02-30")).toBe(false);
    expect(isDateString("22/12/2026")).toBe(false);
    expect(isDateString("")).toBe(false);
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysBetween("2026-12-22", "2027-01-02")).toBe(11);
    expect(daysBetween("2026-12-22", "2026-12-20")).toBe(-2);
  });

  it("buckets departures into parts of the day by Lagos hour", () => {
    expect(partOfDay("2026-12-22T04:30:00Z")).toBe("morning"); // 05:30
    expect(partOfDay("2026-12-22T11:00:00Z")).toBe("afternoon"); // 12:00
    expect(partOfDay("2026-12-22T17:00:00Z")).toBe("evening"); // 18:00
    expect(partOfDay("2026-12-22T21:00:00Z")).toBe("night"); // 22:00
    expect(partOfDay("2026-12-22T02:00:00Z")).toBe("night"); // 03:00
  });
});

describe("isPast", () => {
  it("compares against the given clock", async () => {
    const { isPast } = await import("./time");
    const now = new Date("2026-12-22T05:00:00Z");
    expect(isPast("2026-12-22T04:59:59Z", now)).toBe(true);
    expect(isPast("2026-12-22T05:00:00Z", now)).toBe(true);
    expect(isPast("2026-12-22T05:00:01Z", now)).toBe(false);
  });
});

describe("lagosLocalToUtc", () => {
  it("treats the form time as Lagos time (UTC+1)", () => {
    expect(lagosLocalToUtc("2026-12-22", "06:00")).toBe("2026-12-22T05:00:00.000Z");
    expect(lagosLocalToUtc("2026-12-22", "00:30")).toBe("2026-12-21T23:30:00.000Z");
  });

  it("rejects bad dates and times", () => {
    expect(lagosLocalToUtc("2026-02-30", "06:00")).toBeNull();
    expect(lagosLocalToUtc("2026-12-22", "24:00")).toBeNull();
    expect(lagosLocalToUtc("2026-12-22", "6:00")).toBeNull();
  });

  it("round-trips with utcToLagosInputs", () => {
    expect(utcToLagosInputs("2026-12-21T23:30:00.000Z")).toEqual({ date: "2026-12-22", time: "00:30" });
    expect(utcToLagosInputs(lagosLocalToUtc("2027-01-01", "18:45")!)).toEqual({ date: "2027-01-01", time: "18:45" });
  });
});
