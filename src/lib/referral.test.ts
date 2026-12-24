import { describe, expect, it } from "vitest";
import { normalizeReferralCode, referralErrorMessage } from "./referral";

describe("normalizeReferralCode", () => {
  it("accepts 6 characters in any case, ignoring spaces and dashes", () => {
    expect(normalizeReferralCode("k7m-p2q")).toBe("K7MP2Q");
    expect(normalizeReferralCode(" ABCDEF ")).toBe("ABCDEF");
  });
  it("rejects lookalike characters, wrong lengths, and non-strings", () => {
    expect(normalizeReferralCode("ABCDE0")).toBeNull();
    expect(normalizeReferralCode("ABCDI2")).toBeNull();
    expect(normalizeReferralCode("ABCDE")).toBeNull();
    expect(normalizeReferralCode("ABCDEFG")).toBeNull();
    expect(normalizeReferralCode(null)).toBeNull();
  });
});

describe("referralErrorMessage", () => {
  it("explains unknown and own codes", () => {
    expect(referralErrorMessage("UNKNOWN_CODE")).toMatch(/recognise/);
    expect(referralErrorMessage("OWN_CODE")).toMatch(/your own/);
    expect(referralErrorMessage("X")).toMatch(/can't be used/);
  });
});
