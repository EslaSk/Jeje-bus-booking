/**
 * Demo-mode payment gateway. Runs entirely in the browser: no network calls,
 * no real money. Card outcomes come from the test card number:
 *
 *   4111 1111 1111 1111  -> success
 *   4000 0000 0000 0002  -> declined by the bank
 *   anything else        -> declined: "Card declined. Try a test card."
 *
 * Bank transfers always succeed once the customer says they have paid.
 */
import { CODE_ALPHABET, type RandomSource } from "../codes";
import { validateCard } from "./card";
import type { CardDetails, PaymentGateway, PaymentRequest, PaymentResult, TransferAccount } from "./types";

export const MOCK_PROVIDER = "mock";

export const TEST_CARDS = {
  success: "4111111111111111",
  declined: "4000000000000002",
} as const;

/** How long the fake bank takes to answer: 2 to 3 seconds, per the spec. */
export const MOCK_PROCESSING_MS = 2400;

export const MOCK_REFERENCE_PATTERN = /^MOCK-[A-HJ-NP-Z2-9]{10}$/;

export type CardOutcome =
  | { ok: true }
  | { ok: false; reason: "declined"; message: string };

/** The decision the fake bank makes for a card number. */
export function mockCardOutcome(cardNumber: string): CardOutcome {
  const digits = cardNumber.replace(/\D/g, "");
  if (digits === TEST_CARDS.success) return { ok: true };
  if (digits === TEST_CARDS.declined) {
    return { ok: false, reason: "declined", message: "Your bank declined this card. Try another card or pay by bank transfer." };
  }
  return { ok: false, reason: "declined", message: "Card declined. Try a test card." };
}

export function mockTransactionRef(random: RandomSource = (b) => crypto.getRandomValues(b)): string {
  const bytes = random(new Uint8Array(10));
  let ref = "MOCK-";
  for (const byte of bytes) ref += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return ref;
}

type Options = {
  processingMs?: number;
  wait?: (ms: number) => Promise<void>;
  random?: RandomSource;
};

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createMockGateway({ processingMs = MOCK_PROCESSING_MS, wait = defaultWait, random }: Options = {}): PaymentGateway {
  const success = (request: PaymentRequest, method: "card" | "bank_transfer"): PaymentResult => ({
    status: "success",
    provider: MOCK_PROVIDER,
    method,
    transactionRef: mockTransactionRef(random),
    amountNgn: request.amountNgn,
    bookingReference: request.bookingReference,
  });

  return {
    provider: MOCK_PROVIDER,
    demo: true,

    async payByCard(request: PaymentRequest, card: CardDetails): Promise<PaymentResult> {
      // The form validates first; this is a backstop so a bad card never "succeeds".
      if (Object.keys(validateCard(card)).length > 0) {
        return { status: "failed", provider: MOCK_PROVIDER, method: "card", reason: "error", message: "Check your card details and try again." };
      }
      await wait(processingMs);
      const outcome = mockCardOutcome(card.number);
      // Only the outcome leaves this function. The card itself is dropped here.
      return outcome.ok
        ? success(request, "card")
        : { status: "failed", provider: MOCK_PROVIDER, method: "card", reason: outcome.reason, message: outcome.message };
    },

    async confirmTransfer(request: PaymentRequest, account: TransferAccount): Promise<PaymentResult> {
      void account; // a real provider would match the incoming transfer to this account
      await wait(processingMs);
      return success(request, "bank_transfer");
    },
  };
}
