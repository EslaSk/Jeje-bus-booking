import { describe, expect, it } from "vitest";
import { dateStripStart, parseSearchParams, searchHref } from "./search";

const today = "2026-12-21";

describe("parseSearchParams", () => {
  it("accepts a full query", () => {
    expect(parseSearchParams({ from: "Abuja", to: "Lagos", date: "2026-12-24" }, today)).toEqual({
      ok: true,
      query: { from: "Abuja", to: "Lagos", date: "2026-12-24" },
    });
  });

  it("defaults the date to today and trims input", () => {
    const parsed = parseSearchParams({ from: "  Abuja ", to: "Kano" }, today);
    expect(parsed).toEqual({ ok: true, query: { from: "Abuja", to: "Kano", date: today } });
  });

  it("takes the first value when a param is repeated", () => {
    const parsed = parseSearchParams({ from: ["Abuja", "Kano"], to: "Enugu" }, today);
    expect(parsed.ok && parsed.query.from).toBe("Abuja");
  });

  it.each([
    [{ to: "Lagos" }, "missing"],
    [{ from: "Abuja", to: "abuja" }, "same-city"],
    [{ from: "Abuja", to: "Lagos", date: "tomorrow" }, "bad-date"],
    [{ from: "Abuja", to: "Lagos", date: "2026-12-20" }, "past-date"],
    [{ from: "Abuja", to: "Lagos", date: "2027-06-01" }, "too-far"],
  ])("rejects %j as %s", (raw, reason) => {
    const parsed = parseSearchParams(raw, today);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toBe(reason);
  });

  it("falls back to today for an unusable date, keeping the cities", () => {
    const parsed = parseSearchParams({ from: "Abuja", to: "Lagos", date: "2026-12-01" }, today);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.partial).toEqual({ from: "Abuja", to: "Lagos", date: today });
  });
});

describe("searchHref", () => {
  it("encodes cities with spaces", () => {
    expect(searchHref({ from: "Abuja", to: "Port Harcourt", date: "2026-12-24" })).toBe(
      "/search?from=Abuja&to=Port+Harcourt&date=2026-12-24",
    );
  });

  it("adds the vehicle type only when one is chosen", () => {
    expect(searchHref({ from: "Lagos", to: "Ibadan", date: "2026-12-24", vehicle: "comfort" })).toBe(
      "/search?from=Lagos&to=Ibadan&date=2026-12-24&vehicle=comfort",
    );
    expect(searchHref({ from: "Lagos", to: "Ibadan", date: "2026-12-24", vehicle: undefined })).toBe(
      "/search?from=Lagos&to=Ibadan&date=2026-12-24",
    );
  });
});

describe("parseSearchParams vehicle", () => {
  it("keeps a vehicle type slug, lower-cased", () => {
    const parsed = parseSearchParams({ from: "Lagos", to: "Ibadan", date: today, vehicle: "Comfort" }, today);
    expect(parsed).toEqual({ ok: true, query: { from: "Lagos", to: "Ibadan", date: today, vehicle: "comfort" } });
  });

  it("treats an empty or malformed vehicle as any vehicle", () => {
    for (const vehicle of ["", "  ", "<script>", "a".repeat(40), "1coach"]) {
      const parsed = parseSearchParams({ from: "Lagos", to: "Ibadan", date: today, vehicle }, today);
      expect(parsed).toEqual({ ok: true, query: { from: "Lagos", to: "Ibadan", date: today } });
    }
  });

  it("remembers the vehicle when the search is incomplete", () => {
    const parsed = parseSearchParams({ vehicle: "coach" }, today);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.partial.vehicle).toBe("coach");
  });
});

describe("dateStripStart", () => {
  it("centres the strip on the chosen date", () => {
    expect(dateStripStart("2026-12-28", today)).toBe("2026-12-25");
  });
  it("never starts before today", () => {
    expect(dateStripStart("2026-12-22", today)).toBe(today);
  });
});
