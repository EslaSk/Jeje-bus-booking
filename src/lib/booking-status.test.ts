import { describe, expect, it } from "vitest";
import { canTransition, effectiveStatus, isFinal, type BookingStatus } from "./booking-status";

const ALL: BookingStatus[] = ["held", "paid", "expired", "cancelled"];

describe("canTransition", () => {
  it("allows only held -> paid, held -> expired, and paid -> cancelled", () => {
    const allowed = ALL.flatMap((from) => ALL.filter((to) => canTransition(from, to)).map((to) => `${from}->${to}`));
    expect(allowed).toEqual(["held->paid", "held->expired", "paid->cancelled"]);
  });

  it("treats expired and cancelled as final", () => {
    expect(isFinal("paid")).toBe(false);
    expect(isFinal("cancelled")).toBe(true);
    expect(isFinal("expired")).toBe(true);
    expect(isFinal("held")).toBe(false);
  });
});

describe("effectiveStatus", () => {
  const now = Date.parse("2026-12-22T08:00:00Z");

  it("keeps a hold that has time left", () => {
    expect(effectiveStatus("held", "2026-12-22T08:00:01Z", now)).toBe("held");
  });

  it("expires a hold at or after its expiry time, before any sweep runs", () => {
    expect(effectiveStatus("held", "2026-12-22T08:00:00Z", now)).toBe("expired");
    expect(effectiveStatus("held", "2026-12-22T07:50:00Z", now)).toBe("expired");
    expect(effectiveStatus("held", null, now)).toBe("expired");
  });

  it("leaves final statuses alone", () => {
    expect(effectiveStatus("paid", "2026-12-22T07:50:00Z", now)).toBe("paid");
    expect(effectiveStatus("expired", "2026-12-22T09:00:00Z", now)).toBe("expired");
  });
});
