/**
 * Card form helpers: formatting as you type and live validation. Pure
 * functions, used only in the browser. Nothing here stores or sends card data.
 */
import type { CardDetails } from "./types";

export const CARD_DIGITS = 16;

export type CardField = keyof CardDetails;
export type CardErrors = Partial<Record<CardField, string>>;

const digitsOnly = (value: string) => value.replace(/\D/g, "");

/** "4111111111111111" -> "4111 1111 1111 1111" (max 16 digits). */
export function formatCardNumber(input: string): string {
  return digitsOnly(input)
    .slice(0, CARD_DIGITS)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Formats expiry as MM/YY while typing. "1" -> "1", "12" -> "12/", "125" -> "12/5",
 * "9" -> "09/" (a month can't start with 2-9 and have two digits).
 * Pass `deleting` when the user is backspacing so the slash doesn't reappear.
 */
export function formatExpiry(input: string, deleting = false): string {
  let digits = digitsOnly(input).slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length < 2) return digits;
  if (digits.length === 2) return deleting ? digits : `${digits}/`;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function formatCvv(input: string): string {
  return digitsOnly(input).slice(0, 3);
}

/** Month index (year * 12 + month) for "now" in Lagos. */
function lagosMonthIndex(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")!.value);
  const month = Number(parts.find((p) => p.type === "month")!.value);
  return year * 12 + (month - 1);
}

export function validateCardNumber(value: string): string | undefined {
  const digits = digitsOnly(value);
  if (!digits) return "Enter the card number.";
  if (digits.length !== CARD_DIGITS) return "Card number must be 16 digits.";
  return undefined;
}

export function validateExpiry(value: string, now: Date = new Date()): string | undefined {
  if (!value.trim()) return "Enter the expiry date.";
  const m = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!m) return "Use MM/YY, for example 08/29.";
  const month = Number(m[1]);
  if (month < 1 || month > 12) return "Month must be between 01 and 12.";
  const expiryIndex = (2000 + Number(m[2])) * 12 + (month - 1);
  const current = lagosMonthIndex(now);
  if (expiryIndex < current) return "This card has expired.";
  if (expiryIndex > current + 20 * 12) return "Check the expiry year.";
  return undefined;
}

export function validateCvv(value: string): string | undefined {
  if (!value) return "Enter the 3-digit security code.";
  if (!/^\d{3}$/.test(value)) return "Security code must be 3 digits.";
  return undefined;
}

export function validateCard(card: CardDetails, now: Date = new Date()): CardErrors {
  const errors: CardErrors = {};
  const number = validateCardNumber(card.number);
  const expiry = validateExpiry(card.expiry, now);
  const cvv = validateCvv(card.cvv);
  if (number) errors.number = number;
  if (expiry) errors.expiry = expiry;
  if (cvv) errors.cvv = cvv;
  return errors;
}

/** "4111 1111 1111 1111" -> "•••• 1111", for showing which card was used. */
export function maskCardNumber(value: string): string {
  const digits = digitsOnly(value);
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : "••••";
}
