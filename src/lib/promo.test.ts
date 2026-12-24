import { describe, expect, it } from "vitest";
import { normalizePromoCode, promoErrorMessage, promoStatus } from "./promo";

describe("normalizePromoCode", () => {
  it("ignores case, spaces, and dashes", () => {
    expect(normalizePromoCode(" detty-2026 ")).toBe("DETTY2026");
    expect(normalizePromoCode("ea ster27")).toBe("EASTER27");
  });
  it("rejects codes that are too short, too long, or have symbols", () => {
    expect(normalizePromoCode("ABC")).toBeNull();
    expect(normalizePromoCode("A".repeat(21))).toBeNull();
    expect(normalizePromoCode("SALE%")).toBeNull();
    expect(normalizePromoCode("")).toBeNull();
  });
});

describe("promoErrorMessage", () => {
  it("explains each refusal", () => {
    expect(promoErrorMessage("ENDED")).toMatch(/ended/);
    expect(promoErrorMessage("ALREADY_USED")).toMatch(/already used/);
    expect(promoErrorMessage("SOMETHING_ELSE")).toMatch(/can't be used/);
  });
});

describe("promoStatus", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const base = { active: true, startsAt: "2026-12-01T00:00:00Z", endsAt: "2027-01-08T00:00:00Z", uses: 3, maxUses: 500 };
  it("is live inside its dates", () => expect(promoStatus(base, now)).toBe("live"));
  it("knows scheduled, ended, used-up, and off", () => {
    expect(promoStatus({ ...base, startsAt: "2026-12-25T00:00:00Z" }, now)).toBe("scheduled");
    expect(promoStatus({ ...base, endsAt: "2026-12-24T12:00:00Z" }, now)).toBe("ended");
    expect(promoStatus({ ...base, uses: 500 }, now)).toBe("used-up");
    expect(promoStatus({ ...base, active: false }, now)).toBe("off");
  });
  it("has no limit when maxUses is null", () => expect(promoStatus({ ...base, maxUses: null, uses: 99_999 }, now)).toBe("live"));
});
