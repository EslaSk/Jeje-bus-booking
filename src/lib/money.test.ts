import { describe, expect, it } from "vitest";
import { formatNaira } from "./money";

describe("formatNaira", () => {
  it("formats whole naira with the naira sign and thousands separators", () => {
    expect(formatNaira(5000)).toBe("₦5,000");
    expect(formatNaira(18500)).toBe("₦18,500");
    expect(formatNaira(1250000)).toBe("₦1,250,000");
    expect(formatNaira(0)).toBe("₦0");
  });

  it("rejects fractional amounts, because money is never a float", () => {
    expect(() => formatNaira(5000.5)).toThrow(TypeError);
    expect(() => formatNaira(Number.NaN)).toThrow(TypeError);
  });
});
