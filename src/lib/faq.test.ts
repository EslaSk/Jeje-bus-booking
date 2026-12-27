import { describe, expect, it } from "vitest";
import { ALL_FAQ, FAQ_SECTIONS, faqJsonLd, searchFaq, TOP_FAQ } from "./faq";

describe("FAQ content", () => {
  it("has unique ids that are safe in a URL", () => {
    const ids = [...FAQ_SECTIONS.map((s) => s.id), ...ALL_FAQ.map((f) => f.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });
  it("states the real rules", () => {
    const text = (id: string) => ALL_FAQ.find((f) => f.id === id)!.a;
    expect(text("refunds")).toContain("100% back 24 hours or more before departure");
    expect(text("refunds")).toContain("50% back less than 2 hours before departure");
    expect(text("seat-hold")).toMatch(/^10 minutes/);
    expect(text("loyalty")).toContain("never take more than 20% off");
    expect(text("prestige")).toMatch(/₦\s?15,000 a leg/);
  });
  it("shows six top questions on the Help page", () => {
    expect(TOP_FAQ).toHaveLength(6);
    expect(TOP_FAQ.every(Boolean)).toBe(true);
  });
});

describe("searchFaq", () => {
  it("returns everything for an empty query", () => {
    expect(searchFaq("  ")).toBe(FAQ_SECTIONS);
  });
  it("needs every word, from the start of a word, ignoring case", () => {
    const hits = searchFaq("REFUND cancel").flatMap((s) => s.items.map((i) => i.id));
    expect(hits).toContain("refunds");
    expect(searchFaq("efund").length).toBe(0);
  });
  it("matches the section title too and drops empty sections", () => {
    const result = searchFaq("prestige");
    expect(result.map((s) => s.id)).toContain("charter");
    expect(result.every((s) => s.items.length > 0)).toBe(true);
  });
  it("finds nothing for nonsense", () => {
    expect(searchFaq("zzqxj")).toEqual([]);
  });
});

describe("faqJsonLd", () => {
  it("is a schema.org FAQPage with every question", () => {
    const ld = faqJsonLd();
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(ALL_FAQ.length);
    expect(ld.mainEntity[0].acceptedAnswer.text.length).toBeGreaterThan(10);
  });
});
