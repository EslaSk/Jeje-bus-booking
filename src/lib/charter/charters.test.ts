import { describe, expect, it } from "vitest";
import { charterErrorMessage, charterQuoteParams, parseCharterBook, parseCharterQuote } from "./charters";

// 27 Dec 2026, 13:00 in Lagos
const NOW = new Date("2026-12-27T12:00:00Z");
const base = { from: "Lagos", to: "Ibadan", type: "minibus", date: "2026-12-30", time: "08:00", pax: "12", trip: "oneway" };

describe("parseCharterQuote", () => {
  it("reads a one-way quote in Lagos time", () => {
    const r = parseCharterQuote(base, NOW);
    expect(r.ok && r.value).toMatchObject({ pickupAt: "2026-12-30T07:00:00.000Z", returnAt: null, nights: 0, passengers: 12, returnTrip: false });
  });

  it("reads a return trip and counts the nights away", () => {
    const r = parseCharterQuote({ ...base, trip: "return", back: "2027-01-01", backTime: "16:00" }, NOW);
    expect(r.ok && r.value).toMatchObject({ returnAt: "2027-01-01T15:00:00.000Z", nights: 2 });
  });

  it("needs 48 hours' notice", () => {
    const r = parseCharterQuote({ ...base, date: "2026-12-29", time: "06:00" }, NOW);
    expect(!r.ok && r.errors.date).toMatch(/48 hours/);
  });

  it("checks times, vehicle, return, and passengers", () => {
    const r = parseCharterQuote({ ...base, type: "rocket", time: "23:30", trip: "return", back: "2027-01-20", backTime: "09:00", pax: "0" }, NOW);
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["back", "pax", "time", "type"]);
  });

  it("refuses a same-day return before the pickup", () => {
    const r = parseCharterQuote({ ...base, trip: "return", back: base.date, backTime: "07:00" }, NOW);
    expect(!r.ok && r.errors.backTime).toMatch(/after the pickup/);
  });

  it("an empty form is incomplete, not wrong", () => {
    const r = parseCharterQuote({}, NOW);
    expect(!r.ok && r.touched).toBe(false);
  });

  it("round-trips through URL parameters", () => {
    const r = parseCharterQuote({ ...base, trip: "return", back: "2027-01-01", backTime: "16:00" }, NOW);
    if (!r.ok) throw new Error("expected ok");
    const again = parseCharterQuote(Object.fromEntries(charterQuoteParams(r.value)), NOW);
    expect(again).toEqual(r);
  });
});

describe("parseCharterBook", () => {
  it("normalizes the phone and needs the terms accepted", () => {
    expect(parseCharterBook({ pickupPoint: "Jeje Ojota terminal", contactName: "Chika Obi", contactPhone: "0803 123 4567", agree: "on" })).toEqual({
      ok: true,
      value: { pickupPoint: "Jeje Ojota terminal", dropoffPoint: null, contactName: "Chika Obi", contactPhone: "+2348031234567", notes: null },
    });
    const r = parseCharterBook({ pickupPoint: "x", contactName: "", contactPhone: "123" });
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["agree", "contactName", "contactPhone", "pickupPoint"]);
  });
});

describe("charterErrorMessage", () => {
  it("explains database refusals", () => {
    expect(charterErrorMessage("NO_VEHICLE")).toMatch(/already hired/);
    expect(charterErrorMessage(undefined)).toMatch(/couldn't book/);
  });
});

describe("door-to-door", () => {
  it("is a Prestige option carried in the quote", () => {
    const r = parseCharterQuote({ ...base, type: "prestige", pax: "6", d2d: "1" }, NOW);
    expect(r.ok && r.value.doorToDoor).toBe(true);
    if (r.ok) expect(charterQuoteParams(r.value).get("d2d")).toBe("1");
    const bad = parseCharterQuote({ ...base, d2d: "1" }, NOW);
    expect(!bad.ok && bad.errors.d2d).toMatch(/Prestige/);
  });
  it("needs a drop-off address", () => {
    const r = parseCharterBook({ pickupPoint: "12 Aso Drive", contactName: "Kemi", contactPhone: "08031234567", agree: "on" }, { doorToDoor: true });
    expect(!r.ok && r.errors.dropoffPoint).toMatch(/drop you off/);
  });
});
