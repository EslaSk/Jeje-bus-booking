import { describe, expect, it } from "vitest";
import { arrivalAt, blockMinutes, breaksNeeded, checkDriverSchedule, checkVehicleSchedule, DEFAULT_LIMITS as L } from "./schedule";

const at = (h: number, m = 0, day = 1) => new Date(Date.UTC(2027, 0, day, h, m)).toISOString();
const trip = (id: string, departureAt: string, drivingMinutes: number) => ({ tripId: id, departureAt, drivingMinutes, label: id });

describe("breaks and block time", () => {
  it("adds a 30-minute break after every 3 hours of driving", () => {
    expect(breaksNeeded(150, L)).toBe(0);
    expect(breaksNeeded(180, L)).toBe(0);
    expect(breaksNeeded(181, L)).toBe(1);
    expect(breaksNeeded(651, L)).toBe(3); // Lagos-Abuja, ~10h50m driving
    expect(blockMinutes(651, L)).toBe(741);
    expect(arrivalAt({ departureAt: at(6), drivingMinutes: 120 }, L)).toBe(at(8));
  });
});

describe("checkDriverSchedule", () => {
  it("accepts one long trip and a rest day", () => {
    expect(checkDriverSchedule([trip("Lagos-Abuja", at(6), 651), trip("Abuja-Lagos", at(6, 0, 2), 651)], L)).toEqual([]);
  });

  it("accepts short shuttles with enough rest", () => {
    expect(checkDriverSchedule([trip("A", at(6), 120), trip("B", at(9), 120), trip("C", at(12), 120)], L)).toEqual([]);
  });

  it("refuses overlapping trips", () => {
    expect(checkDriverSchedule([trip("A", at(6), 180), trip("B", at(8), 60)], L)).toContain("B starts before A has arrived.");
  });

  it("refuses more than 12.5 hours of driving in 24 hours", () => {
    const problems = checkDriverSchedule([trip("Lagos-Abuja", at(6), 651), trip("Abuja-Lokoja", at(20), 180)], L);
    expect(problems.some((p) => p.includes("of driving in the 24 hours"))).toBe(true);
  });

  it("refuses a day with no 8-hour rest", () => {
    const shuttles = [0, 4, 8, 12, 16, 20].map((h) => trip(`S${h}`, at(h), 90));
    expect(checkDriverSchedule(shuttles, L).some((p) => p.startsWith("No 8h rest"))).toBe(true);
  });

  it("uses the owner's limits", () => {
    const strict = { ...L, maxDailyDrivingMinutes: 300 };
    expect(checkDriverSchedule([trip("A", at(6), 200), trip("B", at(12), 200)], strict).length).toBeGreaterThan(0);
  });
});

describe("checkVehicleSchedule", () => {
  it("needs turnaround time between trips", () => {
    expect(checkVehicleSchedule([trip("A", at(6), 120), trip("B", at(9), 120)], L)).toEqual([]);
    expect(checkVehicleSchedule([trip("A", at(6), 120), trip("B", at(8, 30), 120)], L)).toEqual([
      "Only 30 minutes between A arriving and B; allow 60.",
    ]);
    expect(checkVehicleSchedule([trip("A", at(6), 120), trip("B", at(7), 120)], L)[0]).toMatch(/leaves before A has arrived/);
  });
});
