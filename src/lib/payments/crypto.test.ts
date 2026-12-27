import { describe, expect, it } from "vitest";
import { cryptoQuote, cryptoUnits, demoCryptoAddress, formatCryptoUnits } from "./crypto";

describe("cryptoUnits", () => {
  it("converts naira at the fixed demo rate, rounding up to the shown precision", () => {
    expect(formatCryptoUnits(cryptoUnits(16_000, "USDT"), "USDT")).toBe("10.00");
    expect(formatCryptoUnits(cryptoUnits(37_000, "USDT"), "USDT")).toBe("23.13"); // 23.125 -> up
    expect(formatCryptoUnits(cryptoUnits(1, "USDC"), "USDC")).toBe("0.01");
    expect(formatCryptoUnits(cryptoUnits(160_000_000, "BTC"), "BTC")).toBe("1.00000000");
    expect(formatCryptoUnits(cryptoUnits(23_130, "BTC"), "BTC")).toBe("0.00014457"); // 14456.25 sats -> up
  });

  it("always covers the naira total", () => {
    for (const ngn of [1, 999, 5_000, 18_555, 123_457]) {
      expect(cryptoUnits(ngn, "USDT") * BigInt(1_600)).toBeGreaterThanOrEqual(BigInt(ngn) * BigInt(1_000_000));
      expect(cryptoUnits(ngn, "BTC") * BigInt(160_000_000)).toBeGreaterThanOrEqual(BigInt(ngn) * BigInt(100_000_000));
    }
  });

  it("only takes positive whole naira", () => {
    expect(() => cryptoUnits(0, "USDT")).toThrow(RangeError);
    expect(() => cryptoUnits(10.5, "BTC")).toThrow(RangeError);
  });
});

describe("demoCryptoAddress", () => {
  it("is stable per booking and asset, clearly fake, and different between bookings", () => {
    const a = demoCryptoAddress("JJ-4KQ9TX", "USDT");
    expect(a).toMatch(/^DEMO[0-9a-f]{28}$/);
    expect(demoCryptoAddress("JJ-4KQ9TX", "USDT")).toBe(a);
    expect(demoCryptoAddress("JJ-4KQ9TY", "USDT")).not.toBe(a);
    expect(demoCryptoAddress("JJ-4KQ9TX", "BTC")).not.toBe(a);
  });
});

describe("cryptoQuote", () => {
  it("bundles the amount, network, rate, and demo address", () => {
    expect(cryptoQuote(37_000, "USDT", "JJ-4KQ9TX")).toMatchObject({
      asset: "USDT",
      network: "Tron (TRC-20)",
      amount: "23.13",
      rateNgn: 1_600,
      demo: true,
    });
  });
});
