import { describe, expect, it } from "vitest";
import { DEMO_BANK_NAME, demoAccountNumber, demoTransferAccount } from "./demo-account";

describe("demo transfer account", () => {
  it("is a 10-digit number in the 99 demo range", () => {
    for (const ref of ["JJ-4KQ9TX", "JJ-AAAAAA", "JJ-ZZZZZZ", "JJ-234567"]) {
      expect(demoAccountNumber(ref)).toMatch(/^99\d{8}$/);
    }
  });

  it("stays the same for the same booking, every time", () => {
    const first = demoTransferAccount("JJ-4KQ9TX");
    expect(demoTransferAccount("JJ-4KQ9TX")).toEqual(first);
    expect(demoAccountNumber("JJ-4KQ9TX")).toBe(first.accountNumber);
  });

  it("differs between bookings", () => {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const refs = Array.from({ length: 1000 }, (_, i) => `JJ-4KQ${alphabet[i % 32]}${alphabet[(i >> 5) % 32]}X`);
    expect(new Set(refs).size).toBe(1000);
    expect(new Set(refs.map(demoAccountNumber)).size).toBe(1000);
    expect(demoAccountNumber("JJ-4KQ9TX")).not.toBe(demoAccountNumber("JJ-4KQ9TY"));
  });

  it("is clearly marked as a demo account", () => {
    expect(demoTransferAccount("JJ-4KQ9TX")).toEqual({
      bankName: DEMO_BANK_NAME,
      accountNumber: demoAccountNumber("JJ-4KQ9TX"),
      accountName: "Jeje Bookings / JJ-4KQ9TX",
      demo: true,
    });
  });
});
