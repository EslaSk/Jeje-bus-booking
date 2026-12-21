import { describe, expect, it } from "vitest";
import { calculateTotal } from "./pricing";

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
