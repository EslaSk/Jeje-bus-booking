import { describe, expect, it } from "vitest";
import {
  businessErrorMessage,
  csvCell,
  isMonth,
  lagosMonth,
  monthLabel,
  monthRange,
  parseCompany,
  parseCompanyForm,
  parseReport,
  reportCsv,
  type ReportRow,
  shiftMonth,
  summariseReport,
} from "./company";

const row = (over: Partial<ReportRow> = {}): ReportRow => ({
  kind: "seat",
  code: "JJ-AAAAA2",
  travelAt: "2027-01-10T07:00:00Z",
  origin: "Lagos",
  destination: "Abuja",
  traveller: "Tunde Staff",
  travellerEmail: "tunde@acme.ng",
  seats: 1,
  status: "paid",
  paidNgn: 30_000,
  refundNgn: 0,
  ...over,
});

describe("parseCompanyForm", () => {
  it("cleans and accepts a valid company", () => {
    expect(parseCompanyForm({ name: "  Acme   Ltd ", rcNumber: "rc 123-456", billingEmail: " Travel@Acme.NG " })).toEqual({
      ok: true,
      value: { name: "Acme Ltd", rcNumber: "RC123456", billingEmail: "travel@acme.ng" },
    });
  });
  it("makes the RC number optional", () => {
    const r = parseCompanyForm({ name: "Acme", rcNumber: "", billingEmail: "a@acme.ng" });
    expect(r.ok && r.value.rcNumber).toBeNull();
  });
  it("reports each bad field", () => {
    const r = parseCompanyForm({ name: "A", rcNumber: "XY12", billingEmail: "nope" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["billingEmail", "name", "rcNumber"]);
  });
});

describe("months", () => {
  it("uses the Lagos month, which starts an hour before UTC's", () => {
    expect(lagosMonth(new Date("2027-01-31T22:59:00Z"))).toBe("2027-01");
    expect(lagosMonth(new Date("2027-01-31T23:00:00Z"))).toBe("2027-02");
  });
  it("gives UTC bounds for a Lagos month", () => {
    expect(monthRange("2027-01")).toEqual({ from: "2026-12-31T23:00:00.000Z", to: "2027-01-31T23:00:00.000Z" });
    expect(monthRange("2027-12").to).toBe("2027-12-31T23:00:00.000Z");
  });
  it("moves across years", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
  it("validates and labels months", () => {
    expect(isMonth("2027-13")).toBe(false);
    expect(isMonth("2027-02")).toBe(true);
    expect(monthLabel("2027-02")).toBe("February 2027");
  });
});

describe("summariseReport", () => {
  it("totals spend after refunds and ranks travellers", () => {
    const s = summariseReport([
      row(),
      row({ code: "JJ-BBBBB2", seats: 2, paidNgn: 60_000 }),
      row({ code: "JJ-CCCCC2", status: "cancelled", paidNgn: 30_000, refundNgn: 22_500 }),
      row({ kind: "charter", code: "CH-AAAAA2", traveller: "Ada Boss", travellerEmail: "ada@acme.ng", seats: 9, status: "confirmed", paidNgn: 348_200 }),
    ]);
    expect(s).toMatchObject({ trips: 3, seatTrips: 2, charters: 1, seats: 12, spentNgn: 445_700, refundedNgn: 22_500 });
    expect(s.byTraveller).toEqual([
      { name: "Ada Boss", email: "ada@acme.ng", trips: 1, spentNgn: 348_200 },
      { name: "Tunde Staff", email: "tunde@acme.ng", trips: 2, spentNgn: 97_500 },
    ]);
  });
  it("is empty for no rows", () => {
    expect(summariseReport([])).toMatchObject({ trips: 0, spentNgn: 0, byTraveller: [] });
  });
});

describe("CSV", () => {
  it("quotes commas and quotes, and defuses formulas", () => {
    expect(csvCell('Acme, "the best"')).toBe('"Acme, ""the best"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
  });
  it("writes a header and one line per trip with the net amount", () => {
    const csv = reportCsv([row({ status: "cancelled", refundNgn: 7_500 })], () => "10 Jan 2027, 08:00");
    const lines = csv.trimEnd().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Net (NGN)");
    expect(lines[1]).toBe('"10 Jan 2027, 08:00",Bus seats,JJ-AAAAA2,Lagos,Abuja,Tunde Staff,tunde@acme.ng,1,cancelled,30000,7500,22500');
  });
});

describe("parsing", () => {
  it("reads the company with admin lists", () => {
    const c = parseCompany({ id: "c1", name: "Acme", role: "admin", billing_email: "a@acme.ng", members: [{ user_id: "u1", name: "Ada", email: "a@x.ng", role: "admin", joined_at: "t" }], invites: [] });
    expect(c?.members?.[0]).toEqual({ userId: "u1", name: "Ada", email: "a@x.ng", role: "admin", joinedAt: "t" });
    expect(c?.invites).toEqual([]);
  });
  it("gives members no lists and rejects junk", () => {
    expect(parseCompany({ id: "c1", name: "Acme", role: "member" })?.members).toBeNull();
    expect(parseCompany(null)).toBeNull();
    expect(parseReport("x")).toEqual([]);
    expect(parseReport([{ kind: "charter", paid_ngn: "100.7", seats: 4 }])[0]).toMatchObject({ kind: "charter", paidNgn: 100, seats: 4 });
  });
  it("maps database errors to plain messages", () => {
    expect(businessErrorMessage("INVITE_INVALID")).toMatch(/expired or was already used/);
    expect(businessErrorMessage("weird")).toMatch(/try again/);
  });
});
