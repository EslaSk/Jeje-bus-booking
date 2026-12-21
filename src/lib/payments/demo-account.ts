/**
 * The demo bank account shown for "Bank transfer". It is generated from the
 * booking reference, so it is created once per booking and is the same every
 * time the passenger comes back to the payment page. It is not a real account.
 */
import type { TransferAccount } from "./types";

export const DEMO_BANK_NAME = "Jeje Demo Bank";

/** 32-bit FNV-1a: small, fast, stable across runtimes. */
function fnv1a(text: string, seed = 0x811c9dc5): number {
  let hash = seed;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Murmur3 finaliser: spreads small input differences across all 32 bits. */
function mix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** 10-digit account number starting with 99, the range we keep for demo accounts. */
export function demoAccountNumber(bookingReference: string): string {
  const high = BigInt(mix32(fnv1a(bookingReference)));
  const low = BigInt(mix32(fnv1a(bookingReference, 0x9e3779b9)));
  const eightDigits = ((high << BigInt(32)) | low) % BigInt(100_000_000);
  return `99${eightDigits.toString().padStart(8, "0")}`;
}

export function demoTransferAccount(bookingReference: string): TransferAccount {
  return {
    bankName: DEMO_BANK_NAME,
    accountNumber: demoAccountNumber(bookingReference),
    accountName: `Jeje Bookings / ${bookingReference}`,
    demo: true,
  };
}
