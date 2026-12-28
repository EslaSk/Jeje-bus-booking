import { describe, expect, it } from "vitest";
import { PRIVACY, TERMS, TERMS_VERSION } from "./legal";

describe("legal documents", () => {
  it("has a date-shaped version the database accepts", () => {
    expect(TERMS_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("has unique section ids in each document", () => {
    for (const doc of [TERMS, PRIVACY]) {
      const ids = doc.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it("quotes the real refund rules and the mock-payment warning", () => {
    const text = JSON.stringify(TERMS);
    expect(text).toContain("24 hours or more before departure: 100% of what you paid");
    expect(text).toContain("Payments are simulated");
  });
  it("names the NDPA and says card details are never stored", () => {
    const text = JSON.stringify(PRIVACY);
    expect(text).toContain("Nigeria Data Protection Act 2023");
    expect(text).toContain("never store card numbers");
  });
});
