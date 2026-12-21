import { describe, expect, it } from "vitest";
import { COACH_LAYOUT, COMFORT_LAYOUT, MINIBUS_LAYOUT } from "@/test/layouts";
import {
  aisleColumns,
  LayoutError,
  listSeats,
  MAX_SEATS_PER_BOOKING,
  nextSeat,
  parseLayout,
  reconcileSelection,
  seatLabel,
  seatState,
  toggleSeat,
  type OccupiedStatus,
} from "./seats";

const minibus = parseLayout(MINIBUS_LAYOUT);
const comfort = parseLayout(COMFORT_LAYOUT);
const coach = parseLayout(COACH_LAYOUT);
const occ = (entries: [string, OccupiedStatus][]) => new Map(entries);

describe("layouts", () => {
  it("lists every seat for each vehicle type, front to back", () => {
    expect(listSeats(minibus).map((s) => s.seatNumber)).toHaveLength(18);
    expect(listSeats(comfort).map((s) => s.seatNumber)).toEqual(["1A", "1B", "2A", "2B", "2C", "3A", "3B"]);
    const coachSeats = listSeats(coach).map((s) => s.seatNumber);
    expect(coachSeats).toHaveLength(50);
    expect(coachSeats.slice(-2)).toEqual(["13A", "13B"]);
  });

  it("finds the aisle column", () => {
    expect(aisleColumns(coach)).toEqual([2]);
    expect(aisleColumns(minibus)).toEqual([2]);
    expect(aisleColumns(comfort)).toEqual([]);
  });

  it("rejects malformed layouts", () => {
    expect(() => parseLayout(null)).toThrow(LayoutError);
    expect(() => parseLayout({ columns: 2, rows: [{ row: 1, cells: ["A"] }] })).toThrow(/exactly 2 cells/);
    expect(() => parseLayout({ columns: 1, rows: [{ row: 1, cells: ["a"] }] })).toThrow(/invalid cell/);
    expect(() =>
      parseLayout({ columns: 1, rows: [{ row: 1, cells: ["A"] }, { row: 1, cells: ["A"] }] }),
    ).toThrow(/duplicate/);
  });
});

describe("seatState", () => {
  const occupied = occ([
    ["1A", "held"],
    ["1B", "taken"],
  ]);
  it("returns each of the four states", () => {
    expect(seatState("1C", occupied, new Set())).toBe("available");
    expect(seatState("1C", occupied, new Set(["1C"]))).toBe("selected");
    expect(seatState("1A", occupied, new Set())).toBe("held");
    expect(seatState("1B", occupied, new Set())).toBe("taken");
  });
  it("lets someone else's hold or purchase win over your selection", () => {
    expect(seatState("1A", occupied, new Set(["1A"]))).toBe("held");
  });
});

describe("toggleSeat", () => {
  const occupied = occ([["4B", "taken"]]);
  it("selects and deselects", () => {
    const added = toggleSeat([], "2A", occupied);
    expect(added).toEqual({ ok: true, selected: ["2A"], change: "added" });
    const removed = toggleSeat(["2A", "3C"], "2A", occupied);
    expect(removed).toEqual({ ok: true, selected: ["3C"], change: "removed" });
  });
  it("refuses held or taken seats", () => {
    expect(toggleSeat([], "4B", occupied)).toEqual({ ok: false, reason: "unavailable" });
  });
  it(`caps a booking at ${MAX_SEATS_PER_BOOKING} seats`, () => {
    const full = ["1A", "1B", "1C", "1D", "2A", "2B"];
    expect(toggleSeat(full, "3A", occupied)).toEqual({ ok: false, reason: "limit" });
    expect(toggleSeat(full, "1A", occupied).ok).toBe(true); // can still deselect
  });
});

describe("reconcileSelection", () => {
  it("drops seats someone else has since held or bought", () => {
    expect(reconcileSelection(["4B", "5A"], occ([["4B", "held"]]))).toEqual({ kept: ["5A"], lost: ["4B"] });
  });
});

describe("nextSeat (keyboard navigation)", () => {
  const seats = listSeats(coach);
  it("moves within a row and skips the aisle", () => {
    expect(nextSeat(seats, "4B", "right")).toBe("4C");
    expect(nextSeat(seats, "4C", "left")).toBe("4B");
  });
  it("stops at the edges", () => {
    expect(nextSeat(seats, "4A", "left")).toBe("4A");
    expect(nextSeat(seats, "1B", "up")).toBe("1B");
    expect(nextSeat(seats, "13B", "down")).toBe("13B");
  });
  it("moves between rows to the nearest seat", () => {
    expect(nextSeat(seats, "4B", "down")).toBe("5B");
    expect(nextSeat(seats, "12D", "down")).toBe("13B"); // back row has only A and B
  });
  it("handles uneven rows in the Sienna", () => {
    const s = listSeats(comfort);
    expect(nextSeat(s, "1A", "down")).toBe("2A");
    expect(nextSeat(s, "1B", "down")).toBe("2C");
    expect(nextSeat(s, "2B", "down")).toBe("3A"); // tie: centre seat goes to the left
    expect(nextSeat(s, "2B", "up")).toBe("1A");
  });
});

describe("seatLabel", () => {
  it("reads like 'Seat 4B, available, ₦5,000'", () => {
    expect(seatLabel("4B", "available", "₦5,000")).toBe("Seat 4B, available, ₦5,000");
    expect(seatLabel("4B", "selected", "₦5,000")).toBe("Seat 4B, selected, ₦5,000");
    expect(seatLabel("4B", "held", "₦5,000")).toBe("Seat 4B, held by another passenger");
    expect(seatLabel("4B", "taken", "₦5,000")).toBe("Seat 4B, taken");
  });
});
