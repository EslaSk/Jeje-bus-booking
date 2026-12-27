import { describe, expect, it, vi } from "vitest";
import {
  createMockGateway,
  MOCK_PROCESSING_MS,
  MOCK_REFERENCE_PATTERN,
  mockCardOutcome,
  mockTransactionRef,
  TEST_CARDS,
} from "./mock-gateway";
import type { PaymentRequest } from "./types";

const request: PaymentRequest = { bookingReference: "JJ-4KQ9TX", amountNgn: 39_000, email: "ada@example.com" };
const card = (number: string) => ({ number, expiry: "12/39", cvv: "123" });
const instant = () => Promise.resolve();

describe("mockCardOutcome", () => {
  it("approves 4111 1111 1111 1111", () => {
    expect(mockCardOutcome("4111 1111 1111 1111")).toEqual({ ok: true });
    expect(mockCardOutcome(TEST_CARDS.success)).toEqual({ ok: true });
  });

  it("declines 4000 0000 0000 0002", () => {
    expect(mockCardOutcome("4000 0000 0000 0002")).toMatchObject({ ok: false, reason: "declined" });
  });

  it("declines any other card with the test-card hint", () => {
    expect(mockCardOutcome("5399 8300 0000 0008")).toEqual({
      ok: false,
      reason: "declined",
      message: "Card declined. Try a test card.",
    });
    expect(mockCardOutcome("1234 5678 9012 3456")).toMatchObject({ message: "Card declined. Try a test card." });
  });
});

describe("mock gateway", () => {
  it("returns a success result for the success card", async () => {
    const result = await createMockGateway({ wait: instant }).payByCard(request, card(TEST_CARDS.success));
    expect(result).toMatchObject({
      status: "success",
      provider: "mock",
      method: "card",
      amountNgn: 39_000,
      bookingReference: "JJ-4KQ9TX",
    });
    if (result.status === "success") expect(result.transactionRef).toMatch(MOCK_REFERENCE_PATTERN);
  });

  it("returns a failure for the declined card and for unknown cards", async () => {
    const gateway = createMockGateway({ wait: instant });
    expect(await gateway.payByCard(request, card(TEST_CARDS.declined))).toMatchObject({ status: "failed", reason: "declined" });
    expect(await gateway.payByCard(request, card("5555555555554444"))).toMatchObject({
      status: "failed",
      message: "Card declined. Try a test card.",
    });
  });

  it("never puts card details in the result", async () => {
    const gateway = createMockGateway({ wait: instant });
    for (const number of [TEST_CARDS.success, TEST_CARDS.declined, "5555555555554444"]) {
      const json = JSON.stringify(await gateway.payByCard(request, { number, expiry: "12/39", cvv: "987" }));
      expect(json).not.toContain(number);
      expect(json).not.toContain(number.slice(-4) + '"');
      expect(json).not.toContain("12/39");
      expect(json).not.toContain("987");
    }
  });

  it("refuses incomplete card details without contacting the 'bank'", async () => {
    const wait = vi.fn(instant);
    const result = await createMockGateway({ wait }).payByCard(request, { number: "4111", expiry: "", cvv: "" });
    expect(result).toMatchObject({ status: "failed", reason: "error" });
    expect(wait).not.toHaveBeenCalled();
  });

  it("takes 2 to 3 seconds to answer", async () => {
    expect(MOCK_PROCESSING_MS).toBeGreaterThanOrEqual(2000);
    expect(MOCK_PROCESSING_MS).toBeLessThanOrEqual(3000);
    const wait = vi.fn(instant);
    await createMockGateway({ wait }).payByCard(request, card(TEST_CARDS.success));
    expect(wait).toHaveBeenCalledWith(MOCK_PROCESSING_MS);
  });

  it("confirms a bank transfer", async () => {
    const result = await createMockGateway({ wait: instant }).confirmTransfer(request, {
      bankName: "Jeje Demo Bank",
      accountNumber: "9912345678",
      accountName: "Jeje Bookings / JJ-4KQ9TX",
      demo: true,
    });
    expect(result).toMatchObject({ status: "success", method: "bank_transfer", amountNgn: 39_000 });
  });

  it("gives every payment its own transaction reference", () => {
    const refs = new Set(Array.from({ length: 200 }, () => mockTransactionRef()));
    expect(refs.size).toBe(200);
  });
});

describe("mock OPay and crypto", () => {
  const request = { bookingReference: "JJ-4KQ9TX", amountNgn: 37_000, email: "ada@example.com" };
  const gw = createMockGateway({ wait: async () => {} });

  it("approves an OPay request for a valid number", async () => {
    const r = await gw.payByOpay(request, "0803 123 4567");
    expect(r).toMatchObject({ status: "success", method: "opay", amountNgn: 37_000, bookingReference: "JJ-4KQ9TX" });
  });

  it("declines the OPay test number and refuses a bad number", async () => {
    expect(await gw.payByOpay(request, "0800 000 0000")).toMatchObject({ status: "failed", method: "opay", reason: "cancelled" });
    expect(await gw.payByOpay(request, "12345")).toMatchObject({ status: "failed", reason: "error" });
  });

  it("confirms a crypto payment", async () => {
    const quote = { asset: "USDT" as const, network: "Tron (TRC-20)", amount: "23.13", rateNgn: 1600, address: "DEMO0", demo: true };
    expect(await gw.confirmCrypto(request, quote)).toMatchObject({ status: "success", method: "crypto" });
  });
});
