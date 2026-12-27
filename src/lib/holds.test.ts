import { describe, expect, it } from "vitest";
import { HOLD_MS, holdClock, holdClockSpoken, parseHoldError, seatTakenMessage } from "./holds";

const START = Date.parse("2026-12-22T08:00:00Z");
const EXPIRES = new Date(START + HOLD_MS).toISOString();

describe("holdClock", () => {
  it("starts at 10:00 for a fresh hold", () => {
    expect(holdClock(EXPIRES, START)).toEqual({ expired: false, msLeft: HOLD_MS, label: "10:00", warning: false });
  });

  it("rounds part seconds up so it never shows 00:00 while time remains", () => {
    expect(holdClock(EXPIRES, START + HOLD_MS - 400).label).toBe("00:01");
    expect(holdClock(EXPIRES, START + 61_500).label).toBe("08:59");
  });

  it("warns in the last two minutes", () => {
    expect(holdClock(EXPIRES, START + HOLD_MS - 120_001).warning).toBe(false);
    expect(holdClock(EXPIRES, START + HOLD_MS - 120_000).warning).toBe(true);
  });

  it("is expired exactly at the expiry time and after it", () => {
    expect(holdClock(EXPIRES, START + HOLD_MS - 1).expired).toBe(false);
    expect(holdClock(EXPIRES, START + HOLD_MS)).toMatchObject({ expired: true, msLeft: 0, label: "00:00", warning: false });
    expect(holdClock(EXPIRES, START + HOLD_MS + 60_000)).toMatchObject({ expired: true, label: "00:00" });
  });

  it("never shows more than the hold length when the device clock is behind", () => {
    expect(holdClock(EXPIRES, START - 5_000)).toMatchObject({ msLeft: HOLD_MS, label: "10:00" });
  });

  it("accepts Date values and rejects bad input", () => {
    expect(holdClock(new Date(EXPIRES), new Date(START)).label).toBe("10:00");
    expect(() => holdClock("not a date", START)).toThrow(RangeError);
  });
});

describe("holdClockSpoken", () => {
  it("reads naturally", () => {
    expect(holdClockSpoken(holdClock(EXPIRES, START))).toBe("10 minutes left");
    expect(holdClockSpoken(holdClock(EXPIRES, START + HOLD_MS - 61_000))).toBe("1 minute 1 second left");
    expect(holdClockSpoken(holdClock(EXPIRES, START + HOLD_MS - 30_000))).toBe("30 seconds left");
    expect(holdClockSpoken(holdClock(EXPIRES, START + HOLD_MS))).toBe("Your seat hold has expired");
  });
});

describe("parseHoldError", () => {
  it("extracts the seats from SEAT_TAKEN", () => {
    expect(parseHoldError("SEAT_TAKEN:4B")).toEqual({ kind: "seat_taken", seats: ["4B"] });
    expect(parseHoldError("SEAT_TAKEN:4B,4C")).toEqual({ kind: "seat_taken", seats: ["4B", "4C"] });
    expect(parseHoldError("SEAT_TAKEN:")).toEqual({ kind: "seat_taken", seats: [] });
  });

  it("recognises the other database errors", () => {
    expect(parseHoldError("CODE_COLLISION").kind).toBe("code_collision");
    expect(parseHoldError("TRIP_DEPARTED").kind).toBe("trip_departed");
    expect(parseHoldError("SIGN_IN_REQUIRED").kind).toBe("sign_in_required");
    expect(parseHoldError("PROFILE_INCOMPLETE").kind).toBe("profile_incomplete");
    expect(parseHoldError("TRIP_NOT_FOUND").kind).toBe("trip_not_found");
    expect(parseHoldError("HOLD_NOT_ACTIVE").kind).toBe("hold_not_active");
    expect(parseHoldError("BAD_SEAT:99Z")).toEqual({ kind: "invalid", detail: "BAD_SEAT:99Z" });
    expect(parseHoldError("connection refused")).toEqual({ kind: "unknown", detail: "connection refused" });
  });
});

describe("seatTakenMessage", () => {
  it("names the seats", () => {
    expect(seatTakenMessage(["4B"])).toBe("Seat 4B was just taken.");
    expect(seatTakenMessage(["4B", "4C"])).toBe("Seats 4B and 4C were just taken.");
    expect(seatTakenMessage(["1A", "4B", "4C"])).toBe("Seats 1A, 4B and 4C were just taken.");
    expect(seatTakenMessage([])).toBe("One of your seats was just taken.");
  });
});

describe("holdClock with a longer hold", () => {
  it("counts down from the given maximum (parcels hold for 30 minutes)", () => {
    const now = Date.parse("2026-12-27T10:00:00Z");
    expect(holdClock(new Date(now + 30 * 60_000), now, 30 * 60_000).label).toBe("30:00");
    expect(holdClock(new Date(now + 30 * 60_000), now).label).toBe("10:00");
  });
});
