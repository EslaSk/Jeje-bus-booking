"use client";

import QRCode from "qrcode";
import { useEffect, useId, useState } from "react";
import { formatNaira } from "@/lib/money";
import { CRYPTO_ASSET_LIST, cryptoQuote } from "@/lib/payments/crypto";
import { OPAY_DECLINE_PHONE } from "@/lib/payments/mock-gateway";
import type { CryptoAsset } from "@/lib/payments/types";
import { formatNigerianPhone, normalizeNigerianPhone } from "@/lib/passenger";
import { PayButton } from "./checkout";

/**
 * OPay, demo mode: a plain labelled option (no OPay branding or screens).
 * The phone number stays in this component; only the payment result goes to the server.
 */
export function OpayPanel({ amountNgn, processing, onPay }: { amountNgn: number; processing: boolean; onPay: (phone: string) => void }) {
  const id = useId();
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const error = touched && !normalizeNigerianPhone(phone) ? "Enter the phone number on your OPay account, for example 0803 123 4567." : undefined;

  return (
    <form
      className="mt-5 space-y-4"
      noValidate
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (normalizeNigerianPhone(phone)) onPay(phone);
        else document.getElementById(`${id}-phone`)?.focus();
      }}
    >
      <fieldset disabled={processing} className="space-y-2">
        <legend className="sr-only">OPay</legend>
        <label htmlFor={`${id}-phone`} className="text-sm font-medium">
          OPay phone number
        </label>
        <input
          id={`${id}-phone`}
          type="tel"
          inputMode="tel"
          placeholder="0803 123 4567"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          className={`field ${error ? "border-danger/60" : ""}`}
        />
        {error ? (
          <p id={`${id}-error`} className="text-sm text-danger">
            {error}
          </p>
        ) : (
          <p id={`${id}-hint`} className="text-xs text-mist-400">
            We send a request for {formatNaira(amountNgn)} and you approve it in the app. Demo mode: nothing is sent and no money
            moves. Use {formatNigerianPhone(OPAY_DECLINE_PHONE)} to see a declined request.
          </p>
        )}
      </fieldset>
      <PayButton processing={processing} label={`Send payment request for ${formatNaira(amountNgn)}`} />
    </form>
  );
}

/** Crypto, demo mode: fixed demo rates and a fake address. No wallet, exchange, or blockchain. */
export function CryptoPanel({
  amountNgn,
  reference,
  processing,
  onConfirm,
}: {
  amountNgn: number;
  reference: string;
  processing: boolean;
  onConfirm: (asset: CryptoAsset) => void;
}) {
  const id = useId();
  const [asset, setAsset] = useState<CryptoAsset>("USDT");
  const quote = cryptoQuote(amountNgn, asset, reference);
  const [qr, setQr] = useState<{ address: string; svg: string } | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toString(quote.address, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#04060c", light: "#ffffff" } })
      .then((svg) => live && setQr({ address: quote.address, svg }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [quote.address]);

  return (
    <div className="mt-5 space-y-4">
      <fieldset disabled={processing}>
        <legend className="text-sm font-medium">Coin</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {CRYPTO_ASSET_LIST.map((a) => (
            <label
              key={a}
              className="flex cursor-pointer items-center justify-center rounded-xl border border-white/10 px-3 py-2 text-sm font-medium has-[:checked]:border-accent/70 has-[:checked]:bg-accent/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
            >
              <input type="radio" name={`${id}-asset`} className="sr-only" checked={asset === a} onChange={() => setAsset(a)} />
              {a}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-2xl border border-white/8 bg-ink-900/60 p-4" data-testid="crypto-quote">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-mist-400">Send exactly</p>
          <span className="rounded-full border border-held/50 bg-held/10 px-2.5 py-0.5 text-xs font-semibold text-held">Demo address</span>
        </div>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums" data-testid="crypto-amount">
          {quote.amount} {quote.asset}
        </p>
        <p className="text-xs text-mist-400">
          {formatNaira(amountNgn)} at a fixed demo rate of {formatNaira(quote.rateNgn)} per {quote.asset}. Network: {quote.network}.
        </p>
        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <div
            className="size-32 shrink-0 rounded-xl bg-white p-2"
            role="img"
            aria-label={`QR code for the demo ${quote.asset} address`}
            // Generated by the qrcode library from our own demo address; contains only <svg> and <path>.
            dangerouslySetInnerHTML={qr?.address === quote.address ? { __html: qr.svg } : undefined}
          />
          <div className="min-w-0 text-sm">
            <p className="text-mist-400">Address</p>
            <p className="font-mono text-xs break-all text-mist-100" data-testid="crypto-address">
              {quote.address}
            </p>
          </div>
        </div>
      </div>
      <p className="text-sm text-mist-400">
        This is a demo address, not a real wallet, so don&apos;t send real coins. Press the button below to simulate the payment arriving.
      </p>
      <PayButton processing={processing} label="Simulate payment received" onClick={() => onConfirm(asset)} />
    </div>
  );
}
