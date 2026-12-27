import { describe, expect, it } from "vitest";
import { NEXT_STEP, parcelErrorMessage, parcelTimeline, parseQuote, parseSend } from "./parcels";

describe("parseQuote", () => {
  it("reads a complete quote", () => {
    expect(parseQuote({ from: "Lagos", to: "Ibadan", size: "medium", kg: "12", fragile: "1", value: "50,000" })).toEqual({
      ok: true,
      value: { from: "Lagos", to: "Ibadan", size: "medium", weightKg: 12, fragile: true, declaredValueNgn: 50_000 },
    });
  });
  it("is untouched with nothing filled in, and checks weight against the size", () => {
    const empty = parseQuote({});
    expect(empty.ok === false && empty.touched).toBe(false);
    const heavy = parseQuote({ from: "Lagos", to: "Ibadan", size: "small", kg: "8" });
    expect(heavy.ok === false && heavy.errors.weightKg).toMatch(/1 to 5 kg/);
    const same = parseQuote({ from: "Lagos", to: "lagos", size: "small", kg: "1" });
    expect(same.ok === false && same.errors.to).toBeTruthy();
    expect(parseQuote({ from: "Lagos", to: "Ibadan", size: "small", kg: "1", value: "900000" }).ok).toBe(false);
  });
});

describe("parseSend", () => {
  const good = { contents: "Two pairs of shoes", senderName: "Sade Ade", senderPhone: "0803 123 4567", receiverName: "Bayo Ade", receiverPhone: "0805 123 4567", agree: "on" };
  it("normalises phones", () => {
    expect(parseSend(good)).toEqual({
      ok: true,
      value: { contents: "Two pairs of shoes", senderName: "Sade Ade", senderPhone: "+2348031234567", receiverName: "Bayo Ade", receiverPhone: "+2348051234567" },
    });
  });
  it("needs the prohibited-items agreement and valid details", () => {
    const r = parseSend({ ...good, agree: undefined, receiverPhone: "123", contents: "x" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["agree", "contents", "receiverPhone"]);
  });
  it("allows sending to yourself only under your own name", () => {
    expect(parseSend({ ...good, receiverPhone: good.senderPhone }).ok).toBe(false);
    expect(parseSend({ ...good, receiverPhone: good.senderPhone, receiverName: "sade ade" }).ok).toBe(true);
  });
});

describe("parcelTimeline", () => {
  it("marks done steps and the current one", () => {
    const steps = parcelTimeline({ status: "dropped_off", paidAt: "a", droppedOffAt: "b", departedAt: null, arrivedAt: null, collectedAt: null });
    expect(steps.map((s) => s.state)).toEqual(["done", "done", "current", "todo", "todo"]);
  });
});

describe("operator steps and errors", () => {
  it("only moves forward one step at a time", () => {
    expect(NEXT_STEP.paid?.status).toBe("dropped_off");
    expect(NEXT_STEP.arrived?.status).toBe("collected");
    expect(NEXT_STEP.collected).toBeUndefined();
  });
  it("explains database errors", () => {
    expect(parcelErrorMessage("NO_PARCEL_SPACE")).toMatch(/no parcel space/);
    expect(parcelErrorMessage("weird")).toMatch(/try again/);
  });
});
