import { describe, expect, it } from "vitest";
import {
  parseOperatorFilter,
  parsePage,
  parsePublicReviews,
  parseReply,
  parseReviewFilters,
  parseSummary,
  reviewerName,
  starBreakdown,
  travelMonth,
} from "./reviews";

describe("parsePublicReviews", () => {
  it("maps the database rows and drops empty replies", () => {
    const [r] = parsePublicReviews([
      { id: "abc", name: "Ada O.", stars: 5, comment: "Great", origin: "Lagos", destination: "Abuja", vehicle_type: "Comfort ride", vehicle_slug: "comfort", travelled_at: "2027-01-01T00:00:00", created_at: "t", reply: "  " },
    ]);
    expect(r).toMatchObject({ id: "abc", name: "Ada O.", stars: 5, vehicleSlug: "comfort", reply: null });
  });
  it("keeps stars between 1 and 5 and survives junk", () => {
    expect(parsePublicReviews([{ stars: 9 }, { stars: -2 }]).map((r) => r.stars)).toEqual([5, 1]);
    expect(parsePublicReviews(null)).toEqual([]);
  });
});

describe("summary", () => {
  it("reads counts and rounds the average", () => {
    const s = parseSummary({ count: 10, average: 4.26, written: 3, stars: [0, 1, 1, 3, 5] });
    expect(s).toEqual({ count: 10, average: 4.3, written: 3, stars: [0, 1, 1, 3, 5] });
    expect(starBreakdown(s)).toEqual([
      { stars: 5, count: 5, percent: 50 },
      { stars: 4, count: 3, percent: 30 },
      { stars: 3, count: 1, percent: 10 },
      { stars: 2, count: 1, percent: 10 },
      { stars: 1, count: 0, percent: 0 },
    ]);
  });
  it("has no average with no ratings", () => {
    const s = parseSummary({ count: 0, average: null, stars: [0, 0, 0, 0, 0] });
    expect(s.average).toBeNull();
    expect(starBreakdown(s).every((b) => b.percent === 0)).toBe(true);
    expect(parseSummary(undefined).stars).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("filters and paging", () => {
  const known = { routes: [{ origin: "Lagos", destination: "Abuja" }], types: ["minibus", "comfort"] };
  it("accepts a real route and vehicle type", () => {
    expect(parseReviewFilters({ route: "Lagos|Abuja", type: "comfort" }, known)).toEqual({ origin: "Lagos", destination: "Abuja", vehicleType: "comfort" });
  });
  it("ignores routes and types that don't exist", () => {
    expect(parseReviewFilters({ route: "Lagos|Mars", type: "rocket" }, known)).toEqual({ origin: null, destination: null, vehicleType: null });
    expect(parseReviewFilters({ route: ["x"] }, known).origin).toBeNull();
  });
  it("pages from 1 to 100", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("101")).toBe(1);
  });
  it("knows the operator filters", () => {
    expect(parseOperatorFilter("hidden")).toBe("hidden");
    expect(parseOperatorFilter("drop table")).toBe("all");
  });
});

describe("reviewerName", () => {
  it("signs with first name and last initial", () => {
    expect(reviewerName("chiamaka   nwosu-obi")).toBe("Chiamaka N.");
    expect(reviewerName("Bayo")).toBe("Bayo");
    expect(reviewerName("  ")).toBe("A Jeje passenger");
  });
});

describe("text", () => {
  it("formats the month of travel", () => {
    expect(travelMonth("2027-01-01T00:00:00")).toBe("January 2027");
    expect(travelMonth("nope")).toBe("");
  });
  it("limits replies to 500 characters", () => {
    expect(parseReply("  Thanks  ")).toEqual({ ok: true, reply: "Thanks" });
    expect(parseReply("x".repeat(501)).ok).toBe(false);
  });
});
