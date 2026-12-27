/**
 * Ticket numbers (TKT-7F3K2Q) and booking references (JJ-4KQ9TX).
 *
 * The alphabet leaves out 0/O and 1/I so codes can be read aloud or typed
 * from a printout without mix-ups. It has exactly 32 characters, so taking a
 * random byte modulo 32 is unbiased. Six characters give 32^6 ≈ 1.07 billion
 * codes; the database's unique constraints catch the rare clash and the hold
 * action retries with fresh codes.
 */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export const TICKET_PREFIX = "TKT-";
export const REFERENCE_PREFIX = "JJ-";

const TICKET_PATTERN = /^TKT-[A-HJ-NP-Z2-9]{6}$/;
const REFERENCE_PATTERN = /^JJ-[A-HJ-NP-Z2-9]{6}$/;

/** Fills a buffer with random bytes. Swappable in tests. */
export type RandomSource = (bytes: Uint8Array) => Uint8Array;

const cryptoRandom: RandomSource = (bytes) => crypto.getRandomValues(bytes);

function randomCode(random: RandomSource): string {
  const bytes = random(new Uint8Array(CODE_LENGTH));
  let code = "";
  for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return code;
}

export function generateTicketNumber(random: RandomSource = cryptoRandom): string {
  return TICKET_PREFIX + randomCode(random);
}

export function generateReferenceCode(random: RandomSource = cryptoRandom): string {
  return REFERENCE_PREFIX + randomCode(random);
}

/** `count` ticket numbers with no repeats among them. */
export function generateTicketNumbers(count: number, random: RandomSource = cryptoRandom): string[] {
  if (!Number.isInteger(count) || count < 0) throw new RangeError("count must be a whole number");
  const numbers = new Set<string>();
  while (numbers.size < count) numbers.add(generateTicketNumber(random));
  return [...numbers];
}

export function isTicketNumber(value: string): boolean {
  return TICKET_PATTERN.test(value);
}

export function isReferenceCode(value: string): boolean {
  return REFERENCE_PATTERN.test(value);
}

/** Accepts what a passenger might type ("jj 4kq9tx", "JJ-4KQ9TX ") and returns the canonical form, or null. */
export function normalizeReferenceCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.startsWith("JJ") ? compact.slice(2) : compact;
  const code = REFERENCE_PREFIX + body;
  return isReferenceCode(code) ? code : null;
}

// --- Jeje Express parcel codes (JX-4KQ9TX) ----------------------------------------

export const PARCEL_PREFIX = "JX-";
const PARCEL_PATTERN = /^JX-[A-HJ-NP-Z2-9]{6}$/;

export function generateParcelCode(random: RandomSource = cryptoRandom): string {
  return PARCEL_PREFIX + randomCode(random);
}

export function isParcelCode(value: string): boolean {
  return PARCEL_PATTERN.test(value);
}

export function normalizeParcelCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.length === 8 && compact.startsWith("JX") ? compact.slice(2) : compact;
  const code = PARCEL_PREFIX + body;
  return isParcelCode(code) ? code : null;
}

// --- Jeje Charter codes (CH-4KQ9TX) ------------------------------------------------

export const CHARTER_PREFIX = "CH-";
const CHARTER_PATTERN = /^CH-[A-HJ-NP-Z2-9]{6}$/;

export function generateCharterCode(random: RandomSource = cryptoRandom): string {
  return CHARTER_PREFIX + randomCode(random);
}

export function isCharterCode(value: string): boolean {
  return CHARTER_PATTERN.test(value);
}

export function normalizeCharterCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.length === 8 && compact.startsWith("CH") ? compact.slice(2) : compact;
  const code = CHARTER_PREFIX + body;
  return isCharterCode(code) ? code : null;
}

// --- Jeje Concierge membership codes (CC-4KQ9TX) ------------------------------------

export const CONCIERGE_PREFIX = "CC-";
const CONCIERGE_PATTERN = /^CC-[A-HJ-NP-Z2-9]{6}$/;

export function generateConciergeCode(random: RandomSource = cryptoRandom): string {
  return CONCIERGE_PREFIX + randomCode(random);
}

export function isConciergeCode(value: string): boolean {
  return CONCIERGE_PATTERN.test(value);
}

/** What a payment can be for: a seat booking, a parcel, a charter, or a Concierge membership. */
export function isPaymentReference(value: string): boolean {
  return isReferenceCode(value) || isParcelCode(value) || isCharterCode(value) || isConciergeCode(value);
}

/** Four digits the receiver gives at the counter to collect a parcel. */
export function generateCollectionCode(random: RandomSource = cryptoRandom): string {
  const bytes = random(new Uint8Array(4));
  return [...bytes].map((b) => String(b % 10)).join("");
}
