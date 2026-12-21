/**
 * The payment interface. Jeje talks to payments through these types only, so
 * the mock gateway (demo mode) can be swapped for Paystack without touching
 * the checkout UI or the booking code.
 *
 * Flow, for any provider:
 *   1. In the browser, the gateway collects payment (card form or transfer)
 *      and returns a PaymentResult. Card details never leave the browser.
 *   2. The browser sends only that result to the server.
 *   3. The server asks the provider's verifier whether the result is genuine
 *      and for the right amount, and only then marks the booking paid.
 */

export type PaymentMethod = "card" | "bank_transfer";

/** What we are asking the customer to pay. */
export type PaymentRequest = {
  bookingReference: string; // JJ-XXXXXX
  amountNgn: number; // whole naira
  email: string;
};

/** Card fields as typed. Lives only in browser memory for the length of one attempt. */
export type CardDetails = {
  number: string;
  expiry: string; // MM/YY
  cvv: string;
};

export type PaymentSuccess = {
  status: "success";
  provider: string; // "mock", later "paystack"
  method: PaymentMethod;
  transactionRef: string; // provider's reference, e.g. MOCK-7F3K2Q9TXA
  amountNgn: number;
  bookingReference: string;
};

export type PaymentFailureReason = "declined" | "insufficient_funds" | "cancelled" | "error";

export type PaymentFailure = {
  status: "failed";
  provider: string;
  method: PaymentMethod;
  reason: PaymentFailureReason;
  /** Safe to show to the customer. */
  message: string;
};

export type PaymentResult = PaymentSuccess | PaymentFailure;

/** Bank details shown for a transfer. */
export type TransferAccount = {
  bankName: string;
  accountNumber: string; // 10 digits
  accountName: string;
  /** True for the mock gateway's made-up account. */
  demo: boolean;
};

/** Runs in the browser. */
export interface PaymentGateway {
  readonly provider: string;
  readonly demo: boolean;
  payByCard(request: PaymentRequest, card: CardDetails): Promise<PaymentResult>;
  /** Resolves once the provider has seen the transfer (or gives up). */
  confirmTransfer(request: PaymentRequest, account: TransferAccount): Promise<PaymentResult>;
}

/** Runs on the server. Decides whether a reported success can be trusted. */
export interface PaymentVerifier {
  readonly provider: string;
  verify(result: PaymentSuccess, expected: { bookingReference: string; amountNgn: number }): Promise<boolean>;
}
