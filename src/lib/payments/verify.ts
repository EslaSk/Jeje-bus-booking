/**
 * Server-side check of a payment result before a booking is marked paid.
 *
 * Demo mode: the mock gateway runs in the browser, so there is no third party
 * to ask. The mock verifier checks the result is well formed and for the right
 * booking and amount. When Paystack replaces the mock, its verifier calls
 * Paystack's "verify transaction" API with the secret key, here on the server.
 */
import { isPaymentReference } from "../codes";
import { MOCK_PROVIDER, MOCK_REFERENCE_PATTERN } from "./mock-gateway";
import { PAYMENT_METHODS, type PaymentMethod, type PaymentSuccess, type PaymentVerifier } from "./types";

export const mockVerifier: PaymentVerifier = {
  provider: MOCK_PROVIDER,
  async verify(result, expected) {
    return (
      result.provider === MOCK_PROVIDER &&
      MOCK_REFERENCE_PATTERN.test(result.transactionRef) &&
      result.bookingReference === expected.bookingReference &&
      result.amountNgn === expected.amountNgn
    );
  },
};

const VERIFIERS: Record<string, PaymentVerifier> = { [MOCK_PROVIDER]: mockVerifier };

const METHODS: readonly PaymentMethod[] = PAYMENT_METHODS;

/**
 * Narrows untrusted input from the browser to a PaymentSuccess, keeping only
 * the known fields (anything else, such as stray card data, is dropped).
 * Returns null for failures and malformed input: only a success can pay.
 */
export function parsePaymentSuccess(input: unknown): PaymentSuccess | null {
  if (!input || typeof input !== "object") return null;
  const r = input as Record<string, unknown>;
  if (r.status !== "success") return null;
  if (typeof r.provider !== "string" || !Object.hasOwn(VERIFIERS, r.provider)) return null;
  if (typeof r.method !== "string" || !METHODS.includes(r.method as PaymentMethod)) return null;
  if (typeof r.transactionRef !== "string" || r.transactionRef.length > 100) return null;
  if (typeof r.amountNgn !== "number" || !Number.isInteger(r.amountNgn) || r.amountNgn <= 0) return null;
  if (typeof r.bookingReference !== "string" || !isPaymentReference(r.bookingReference)) return null;
  return {
    status: "success",
    provider: r.provider,
    method: r.method as PaymentMethod,
    transactionRef: r.transactionRef,
    amountNgn: r.amountNgn,
    bookingReference: r.bookingReference,
  };
}

export async function verifyPayment(
  result: PaymentSuccess,
  expected: { bookingReference: string; amountNgn: number },
): Promise<boolean> {
  const verifier = Object.hasOwn(VERIFIERS, result.provider) ? VERIFIERS[result.provider] : undefined;
  return verifier ? verifier.verify(result, expected) : false;
}
