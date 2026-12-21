import { describe, expect, it } from "vitest";
import { parseLayout } from "@/lib/seats";
import { COACH_LAYOUT, COMFORT_LAYOUT, MINIBUS_LAYOUT } from "@/test/layouts";
import { busGeometry, G, toPercentBox } from "./geometry";

describe("busGeometry", () => {
  it("sizes each vehicle from its layout", () => {
    const coach = busGeometry(parseLayout(COACH_LAYOUT));
    const minibus = busGeometry(parseLayout(MINIBUS_LAYOUT));
    const comfort = busGeometry(parseLayout(COMFORT_LAYOUT));
    expect(coach.width).toBe(minibus.width);
    expect(coach.height).toBe(G.front + 13 * G.rowHeight + G.rear);
    expect(comfort.width).toBeLessThan(minibus.width);
  });

  it("puts seats in their grid cell without overlapping", () => {
    const g = busGeometry(parseLayout(MINIBUS_LAYOUT));
    const a = g.seatRect(0, 0);
    const b = g.seatRect(0, 1);
    expect(a.x + a.width).toBeLessThan(b.x);
    expect(g.seatRect(1, 0).y).toBeGreaterThan(a.y + a.height);
  });

  it("finds the space beside the coach's back row for the toilet", () => {
    const g = busGeometry(parseLayout(COACH_LAYOUT));
    expect(g.rearSpace).not.toBeNull();
    expect(g.rearSpace!.x).toBeGreaterThan(g.columnCenter(2)); // right of the aisle
  });

  it("converts to percentages of the drawing", () => {
    expect(toPercentBox({ x: 50, y: 25, width: 10, height: 100 }, { width: 100, height: 200 })).toEqual({
      left: "50.0000%",
      top: "12.5000%",
      width: "10.0000%",
      height: "50.0000%",
    });
  });
});
