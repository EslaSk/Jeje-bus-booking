import { describe, expect, it } from "vitest";
import { parsePaymentSuccess, verifyPayment } from "./verify";

const good = {
  status: "success",
  provider: "mock",
  method: "card",
  transactionRef: "MOCK-ABCDEFGH23",
  amountNgn: 39_000,
  bookingReference: "JJ-4KQ9TX",
};
const expected = { bookingReference: "JJ-4KQ9TX", amountNgn: 39_000 };

describe("parsePaymentSuccess", () => {
  it("accepts a well-formed success and keeps only known fields", () => {
    expect(parsePaymentSuccess({ ...good, cardNumber: "4111111111111111", cvv: "123" })).toEqual(good);
  });

  it("rejects failures: only a successful payment result can mark a booking paid", () => {
    expect(parsePaymentSuccess({ ...good, status: "failed" })).toBeNull();
  });

  it.each([
    ["unknown provider", { provider: "paypal" }],
    ["prototype key as provider", { provider: "toString" }],
    ["bad method", { method: "cash" }],
    ["fractional amount", { amountNgn: 39_000.5 }],
    ["zero amount", { amountNgn: 0 }],
    ["amount as text", { amountNgn: "39000" }],
    ["bad booking reference", { bookingReference: "JJ-0000" }],
    ["missing transaction ref", { transactionRef: undefined }],
  ])("rejects %s", (_, change) => {
    expect(parsePaymentSuccess({ ...good, ...change })).toBeNull();
  });

  it("rejects non-objects", () => {
    expect(parsePaymentSuccess(null)).toBeNull();
    expect(parsePaymentSuccess("success")).toBeNull();
  });
});

describe("verifyPayment (mock provider)", () => {
  const success = parsePaymentSuccess(good)!;

  it("trusts a mock result for the right booking and amount", async () => {
    expect(await verifyPayment(success, expected)).toBe(true);
  });

  it("refuses the wrong amount, the wrong booking, or a malformed reference", async () => {
    expect(await verifyPayment(success, { ...expected, amountNgn: 19_500 })).toBe(false);
    expect(await verifyPayment(success, { ...expected, bookingReference: "JJ-ZZZZZZ" })).toBe(false);
    expect(await verifyPayment({ ...success, transactionRef: "PAID" }, expected)).toBe(false);
  });
});
