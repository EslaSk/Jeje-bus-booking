import { describe, expect, it } from "vitest";
import { averageStars, canRate, formatMinutes, parseRatingForm, parseTripUpdateForm, plannedJourneyMinutes, tripStatus, type TripUpdate } from "./trip-status";

const DEP = "2026-12-28T06:00:00.000Z"; // 07:00 Lagos
const u = (kind: TripUpdate["kind"], at: string, delayMinutes: number | null = null, message: string | null = null): TripUpdate => ({
  kind,
  delayMinutes,
  message,
  createdAt: at,
});

describe("tripStatus", () => {
  it("is on time with no updates and estimates arrival with breaks", () => {
    const s = tripStatus(DEP, 420, []);
    expect(s.label).toBe("On time");
    expect(s.expectedDepartureAt).toBe(DEP);
    // 7 h driving + 2 breaks of 30 min = 8 h
    expect(s.expectedArrivalAt).toBe("2026-12-28T14:00:00.000Z");
  });
  it("moves departure and arrival by the delay", () => {
    const s = tripStatus(DEP, 120, [u("delayed", "2026-12-28T05:30:00Z", 45, "Traffic at Berger")]);
    expect(s).toMatchObject({ label: "Delayed 45 min", tone: "warn", expectedDepartureAt: "2026-12-28T06:45:00.000Z", message: "Traffic at Berger" });
    expect(s.expectedArrivalAt).toBe("2026-12-28T08:45:00.000Z");
  });
  it("uses the newest timing update, and notices only add a message", () => {
    const s = tripStatus(DEP, 120, [
      u("delayed", "2026-12-28T05:30:00Z", 45),
      u("on_time", "2026-12-28T05:40:00Z"),
      u("notice", "2026-12-28T05:50:00Z", null, "Gate 3"),
    ]);
    expect(s).toMatchObject({ label: "On time", expectedDepartureAt: DEP, message: "Gate 3" });
  });
  it("handles a missing driving time", () => {
    expect(tripStatus(DEP, null, [u("departed", "2026-12-28T06:05:00Z")])).toMatchObject({ label: "Departed", tone: "done", expectedArrivalAt: null });
  });
});

describe("formatMinutes and plannedJourneyMinutes", () => {
  it("formats", () => {
    expect([formatMinutes(45), formatMinutes(90), formatMinutes(120)]).toEqual(["45 min", "1 h 30 min", "2 h"]);
  });
  it("adds a break every 3 hours, none at the end", () => {
    expect([plannedJourneyMinutes(120), plannedJourneyMinutes(180), plannedJourneyMinutes(181), plannedJourneyMinutes(600)]).toEqual([120, 180, 211, 690]);
  });
});

describe("parseTripUpdateForm", () => {
  it("needs minutes for a delay and drops them otherwise", () => {
    expect(parseTripUpdateForm({ kind: "delayed", delayMinutes: "30", message: " Flat  tyre " })).toEqual({
      ok: true,
      value: { kind: "delayed", delayMinutes: 30, message: "Flat tyre" },
    });
    expect(parseTripUpdateForm({ kind: "boarding", delayMinutes: "30" })).toEqual({ ok: true, value: { kind: "boarding", delayMinutes: null, message: null } });
    expect(parseTripUpdateForm({ kind: "delayed", delayMinutes: "2" }).ok).toBe(false);
    expect(parseTripUpdateForm({ kind: "notice" }).ok).toBe(false);
    expect(parseTripUpdateForm({ kind: "teleported" }).ok).toBe(false);
  });
});

describe("ratings", () => {
  it("opens after the planned arrival", () => {
    expect(canRate(DEP, 120, new Date("2026-12-28T07:59:00Z"))).toBe(false);
    expect(canRate(DEP, 120, new Date("2026-12-28T08:00:00Z"))).toBe(true);
  });
  it("parses stars and comment", () => {
    expect(parseRatingForm({ stars: "4", comment: " Great " })).toEqual({ ok: true, stars: 4, comment: "Great" });
    expect(parseRatingForm({ stars: "0" }).ok).toBe(false);
    expect(parseRatingForm({ stars: "3", comment: "x".repeat(501) }).ok).toBe(false);
  });
  it("averages to one decimal", () => {
    expect(averageStars([])).toBe(null);
    expect(averageStars([5, 4, 4])).toBe(4.3);
  });
});
