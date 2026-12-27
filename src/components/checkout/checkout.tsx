"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { completePayment, type CompletePaymentResult } from "@/app/book/actions";
import { AlertIcon } from "@/components/icons";
import { formatNaira } from "@/lib/money";
import {
  formatCardNumber,
  formatCvv,
  formatExpiry,
  validateCard,
  type CardErrors,
  type CardField,
} from "@/lib/payments/card";
import { createMockGateway, TEST_CARDS } from "@/lib/payments/mock-gateway";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type CryptoAsset,
  type PaymentGateway,
  type PaymentMethod,
  type PaymentResult,
  type TransferAccount,
} from "@/lib/payments/types";
import { CryptoPanel, OpayPanel } from "./alt-methods";
import { PaymentSuccess } from "./payment-success";

type Props = {
  reference: string;
  amountNgn: number;
  email: string;
  tripId: string;
  seats: { seatNumber: string; ticketNumber: string }[];
  transferAccount: TransferAccount;
  /** Swappable for tests, and later for Paystack. Defaults to the demo-mode mock. */
  gateway?: PaymentGateway;
  /** How long the success screen shows before opening the confirmation page. */
  successDelayMs?: number;
  /**
   * What is being paid for. Seat bookings by default; Jeje Express passes its
   * own server action, wording, and pages.
   */
  purchase?: {
    complete: (reference: string, result: unknown) => Promise<CompletePaymentResult>;
    successHref: string;
    successItems: { label: string; code: string }[];
    successNote: string;
    expiredHref: string;
    expiredTitle: string;
    expiredAction: string;
    heldNoun: string;
  };
};

type Phase =
  | { kind: "idle" }
  | { kind: "processing"; method: PaymentMethod }
  | { kind: "failed"; message: string }
  | { kind: "expired" }
  | { kind: "success" };

const defaultGateway = createMockGateway();

/**
 * Mock checkout. Card details live only in this component's state: the inputs
 * have no `name`, the form has no action, and only the gateway's result is
 * sent to the server.
 */
export function Checkout({
  reference,
  amountNgn,
  email,
  tripId,
  seats,
  transferAccount,
  gateway = defaultGateway,
  successDelayMs = 1600,
  purchase,
}: Props) {
  const complete = purchase?.complete ?? completePayment;
  const heldNoun = purchase?.heldNoun ?? "seats are";
  const ids = useId();
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [card, setCard] = useState({ number: "", expiry: "", cvv: "" });
  const [touched, setTouched] = useState<Partial<Record<CardField, boolean>>>({});
  const alertRef = useRef<HTMLDivElement>(null);

  const processing = phase.kind === "processing";
  const errors: CardErrors = validateCard(card);
  const showError = (field: CardField) => (touched[field] ? errors[field] : undefined);

  useEffect(() => {
    if (phase.kind === "failed" || phase.kind === "expired") alertRef.current?.focus();
  }, [phase.kind]);

  async function settle(result: PaymentResult) {
    if (result.status === "failed") {
      setPhase({ kind: "failed", message: result.message });
      return;
    }
    let outcome: CompletePaymentResult;
    try {
      outcome = await complete(reference, result);
    } catch {
      outcome = { ok: false, error: "unavailable" };
    }
    if (outcome.ok) {
      setCard({ number: "", expiry: "", cvv: "" });
      setPhase({ kind: "success" });
    } else if (outcome.error === "expired") {
      setPhase({ kind: "expired" });
    } else if (outcome.error === "details_missing") {
      setPhase({ kind: "failed", message: "Add passenger details before paying." });
    } else if (outcome.error === "price_changed") {
      // Nothing was charged; a refresh shows the current price.
      setPhase({ kind: "failed", message: "The price changed (a code or discount no longer applies). Nothing was charged. Refresh the page to see the new total." });
    } else {
      setPhase({
        kind: "failed",
        message: `We couldn't confirm your payment. Your ${heldNoun} still held, so please try again.`,
      });
    }
  }

  async function payByCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (processing) return;
    setTouched({ number: true, expiry: true, cvv: true });
    const first = (["number", "expiry", "cvv"] as const).find((f) => errors[f]);
    if (first) {
      document.getElementById(`${ids}-${first}`)?.focus();
      return;
    }
    setPhase({ kind: "processing", method: "card" });
    const result = await gateway.payByCard({ bookingReference: reference, amountNgn, email }, card);
    // A failed attempt clears the security code, as real checkouts do.
    if (result.status === "failed") setCard((c) => ({ ...c, cvv: "" }));
    await settle(result);
  }

  async function confirmTransfer() {
    if (processing) return;
    setPhase({ kind: "processing", method: "bank_transfer" });
    await settle(await gateway.confirmTransfer({ bookingReference: reference, amountNgn, email }, transferAccount));
  }

  async function payByOpay(phone: string) {
    if (processing) return;
    setPhase({ kind: "processing", method: "opay" });
    await settle(await gateway.payByOpay({ bookingReference: reference, amountNgn, email }, phone));
  }

  async function confirmCrypto(asset: CryptoAsset) {
    if (processing) return;
    setPhase({ kind: "processing", method: "crypto" });
    const { cryptoQuote } = await import("@/lib/payments/crypto");
    await settle(await gateway.confirmCrypto({ bookingReference: reference, amountNgn, email }, cryptoQuote(amountNgn, asset, reference)));
  }

  if (phase.kind === "success") {
    return purchase ? (
      <PaymentSuccess reference={reference} items={purchase.successItems} href={purchase.successHref} note={purchase.successNote} delayMs={successDelayMs} />
    ) : (
      <PaymentSuccess reference={reference} seats={seats} delayMs={successDelayMs} />
    );
  }

  if (phase.kind === "expired") {
    return (
      <section ref={alertRef} tabIndex={-1} className="card p-6 text-center sm:p-8" role="alert">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-held/15 text-held">
          <AlertIcon className="size-6" />
        </span>
        <p className="mt-4 font-display text-xl font-semibold" data-testid="hold-expired">
          {purchase?.expiredTitle ?? "Your seat hold expired. Please select your seats again."}
        </p>
        <p className="mt-2 text-sm text-mist-400">No payment was taken.{purchase ? "" : " We’ve released the seats."}</p>
        <Link href={purchase?.expiredHref ?? `/trips/${tripId}`} className="btn-primary mt-6">
          {purchase?.expiredAction ?? "Select seats again"}
        </Link>
      </section>
    );
  }

  return (
    <section className="card relative overflow-hidden p-5 sm:p-6" aria-labelledby={`${ids}-title`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${ids}-title`} className="font-display text-xl font-semibold">
          How would you like to pay?
        </h2>
        <p className="font-display text-lg font-semibold tabular-nums">{formatNaira(amountNgn)}</p>
      </div>

      <fieldset className="mt-4" disabled={processing}>
        <legend className="sr-only">Payment method</legend>
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/8 bg-ink-900/60 p-1.5 sm:grid-cols-4">
          {PAYMENT_METHODS.map((value) => [value, PAYMENT_METHOD_LABELS[value]] as const).map(([value, label]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center justify-center rounded-xl px-3 py-2.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                method === value ? "bg-accent/15 text-accent shadow-glow-sm" : "text-mist-300 hover:bg-white/5"
              }`}
            >
              <input
                type="radio"
                name={`${ids}-method`}
                className="sr-only"
                checked={method === value}
                onChange={() => {
                  setMethod(value);
                  if (phase.kind === "failed") setPhase({ kind: "idle" });
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {phase.kind === "failed" && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          data-testid="payment-error"
          className="mt-4 flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <p className="font-medium text-danger">{phase.message}</p>
            <p className="mt-1 text-mist-300">Your {heldNoun} still held. Try again or switch payment method.</p>
          </div>
        </div>
      )}

      {method === "card" ? (
        // No action and no input names: nothing in this form can be submitted to a server.
        <form className="mt-5 space-y-4" onSubmit={payByCard} noValidate autoComplete="off">
          <fieldset disabled={processing} className="space-y-4">
            <legend className="sr-only">Card details</legend>
            <CardInput
              id={`${ids}-number`}
              label="Card number"
              inputMode="numeric"
              placeholder="4111 1111 1111 1111"
              value={card.number}
              error={showError("number")}
              onChange={(v) => setCard((c) => ({ ...c, number: formatCardNumber(v) }))}
              onBlur={() => setTouched((t) => ({ ...t, number: true }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <CardInput
                id={`${ids}-expiry`}
                label="Expiry (MM/YY)"
                inputMode="numeric"
                placeholder="08/29"
                value={card.expiry}
                error={showError("expiry")}
                onChange={(v) => setCard((c) => ({ ...c, expiry: formatExpiry(v, v.length < c.expiry.length) }))}
                onBlur={() => setTouched((t) => ({ ...t, expiry: true }))}
              />
              <CardInput
                id={`${ids}-cvv`}
                label="CVV"
                inputMode="numeric"
                placeholder="123"
                type="password"
                value={card.cvv}
                error={showError("cvv")}
                onChange={(v) => setCard((c) => ({ ...c, cvv: formatCvv(v) }))}
                onBlur={() => setTouched((t) => ({ ...t, cvv: true }))}
              />
            </div>
          </fieldset>

          <details className="rounded-xl border border-white/8 bg-ink-900/50 p-3 text-sm text-mist-300" open>
            <summary className="cursor-pointer font-medium text-mist-100">Test cards</summary>
            <ul className="mt-2 space-y-1">
              <li>
                <span className="font-mono">{formatCardNumber(TEST_CARDS.success)}</span>: payment succeeds
              </li>
              <li>
                <span className="font-mono">{formatCardNumber(TEST_CARDS.declined)}</span>: card is declined
              </li>
              <li className="text-mist-400">Use any future expiry date and any 3-digit CVV.</li>
            </ul>
          </details>

          <PayButton processing={processing} label={`Pay ${formatNaira(amountNgn)}`} />
        </form>
      ) : method === "opay" ? (
        <OpayPanel amountNgn={amountNgn} processing={processing} onPay={payByOpay} />
      ) : method === "crypto" ? (
        <CryptoPanel amountNgn={amountNgn} reference={reference} processing={processing} onConfirm={confirmCrypto} />
      ) : (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-white/8 bg-ink-900/60 p-4" data-testid="transfer-account">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-mist-400">Transfer exactly</p>
              <span className="rounded-full border border-held/50 bg-held/10 px-2.5 py-0.5 text-xs font-semibold text-held">
                Demo account
              </span>
            </div>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{formatNaira(amountNgn)}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Bank</dt>
                <dd>{transferAccount.bankName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Account number</dt>
                <dd className="font-mono text-lg font-semibold tracking-wider" data-testid="transfer-account-number">
                  {transferAccount.accountNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-mist-400">Account name</dt>
                <dd className="text-right">{transferAccount.accountName}</dd>
              </div>
            </dl>
          </div>
          <p className="text-sm text-mist-400">
            This is a demo account, so don&apos;t send real money. Press the button below to simulate the transfer
            arriving. The account number stays the same for this booking.
          </p>
          <PayButton processing={processing} label="I've made the transfer" onClick={confirmTransfer} />
        </div>
      )}

      {processing && <Processing method={phase.method} />}
    </section>
  );
}

export function PayButton({ processing, label, onClick }: { processing: boolean; label: string; onClick?: () => void }) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={processing}
      aria-busy={processing || undefined}
      className="btn-primary h-12 w-full text-base"
    >
      {processing ? "Processing…" : label}
    </button>
  );
}

const PROCESSING_TEXT: Record<PaymentMethod, string> = {
  card: "Contacting your bank…",
  bank_transfer: "Checking for your transfer…",
  opay: "Waiting for you to approve in OPay…",
  crypto: "Watching for your payment…",
};

/** 2 to 3 seconds of "talking to the bank". Static under reduced motion. */
function Processing({ method }: { method: PaymentMethod }) {
  return (
    <div
      className="absolute inset-0 z-10 grid place-items-center bg-ink-950/80 p-6 backdrop-blur-sm motion-safe:animate-fade-in"
      role="status"
      aria-live="polite"
      data-testid="payment-processing"
    >
      <div className="w-full max-w-xs text-center">
        <div className="processing-road relative mx-auto h-10 w-full overflow-hidden rounded-full border border-white/10 bg-ink-900">
          <span className="processing-dash absolute inset-y-1/2 left-0 h-px w-[200%] -translate-y-1/2" aria-hidden="true" />
          <span className="processing-bus absolute top-1/2 left-2 h-4 w-8 -translate-y-1/2 rounded-md bg-accent shadow-glow-sm" aria-hidden="true" />
        </div>
        <p className="mt-4 font-display text-lg font-semibold">
          {PROCESSING_TEXT[method]}
        </p>
        <p className="mt-1 text-sm text-mist-400">Please don&apos;t close this page.</p>
      </div>
    </div>
  );
}

function CardInput({
  id,
  label,
  value,
  error,
  onChange,
  onBlur,
  ...input
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode" | "placeholder">) {
  return (
    <div>
      <div className="relative">
        <label
          htmlFor={id}
          className="pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase"
        >
          {label}
        </label>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`field font-mono tracking-wide placeholder:text-mist-500/60 ${error ? "border-danger/60" : ""}`}
          {...input}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
