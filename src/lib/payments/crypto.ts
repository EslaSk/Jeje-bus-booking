/**
 * Demo crypto checkout: works out how much USDT, USDC, or BTC covers a naira
 * total at a FIXED demo rate, and makes a fake receiving address for the
 * booking. Nothing here talks to a wallet, exchange, or blockchain, and the
 * addresses are not valid on any network (they start with "DEMO").
 *
 * Amounts are worked out in the asset's smallest unit with whole numbers, and
 * rounded UP, so the passenger never underpays because of rounding.
 */
import type { CryptoAsset, CryptoQuote } from "./types";

type AssetRule = { network: string; decimals: number; rateNgn: number; shownDecimals: number };

/** Fixed demo rates, not live prices. */
export const CRYPTO_ASSETS: Record<CryptoAsset, AssetRule> = {
  USDT: { network: "Tron (TRC-20)", decimals: 6, rateNgn: 1_600, shownDecimals: 2 },
  USDC: { network: "Ethereum (ERC-20)", decimals: 6, rateNgn: 1_600, shownDecimals: 2 },
  BTC: { network: "Bitcoin", decimals: 8, rateNgn: 160_000_000, shownDecimals: 8 },
};

export const CRYPTO_ASSET_LIST = Object.keys(CRYPTO_ASSETS) as CryptoAsset[];

/** Smallest units of `asset` that cover `amountNgn`, rounded up to the shown precision. */
export function cryptoUnits(amountNgn: number, asset: CryptoAsset): bigint {
  if (!Number.isSafeInteger(amountNgn) || amountNgn <= 0) {
    throw new RangeError(`Amount must be a positive whole number of naira, got ${amountNgn}`);
  }
  const rule = CRYPTO_ASSETS[asset];
  const step = BigInt(10) ** BigInt(rule.decimals - rule.shownDecimals);
  const exact = (BigInt(amountNgn) * BigInt(10) ** BigInt(rule.decimals) + BigInt(rule.rateNgn) - BigInt(1)) / BigInt(rule.rateNgn);
  return ((exact + step - BigInt(1)) / step) * step;
}

export function formatCryptoUnits(units: bigint, asset: CryptoAsset): string {
  const rule = CRYPTO_ASSETS[asset];
  const base = BigInt(10) ** BigInt(rule.decimals);
  const whole = units / base;
  const fraction = (units % base).toString().padStart(rule.decimals, "0").slice(0, rule.shownDecimals);
  return `${whole}.${fraction}`;
}

/** Same FNV-1a hash as the demo bank account: stable per booking. */
function fnv1a(text: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** "DEMO" + 28 hex characters, the same every time for this booking and asset. Not a real address. */
export function demoCryptoAddress(bookingReference: string, asset: CryptoAsset): string {
  let hex = "";
  for (let i = 0; hex.length < 28; i++) hex += fnv1a(`${asset}:${bookingReference}`, 0x811c9dc5 + i * 0x9e3779b9).toString(16).padStart(8, "0");
  return `DEMO${hex.slice(0, 28)}`;
}

export function cryptoQuote(amountNgn: number, asset: CryptoAsset, bookingReference: string): CryptoQuote {
  const rule = CRYPTO_ASSETS[asset];
  return {
    asset,
    network: rule.network,
    amount: formatCryptoUnits(cryptoUnits(amountNgn, asset), asset),
    rateNgn: rule.rateNgn,
    address: demoCryptoAddress(bookingReference, asset),
    demo: true,
  };
}
