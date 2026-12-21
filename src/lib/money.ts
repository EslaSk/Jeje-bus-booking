/**
 * Money is always whole naira, stored and passed around as integers.
 * Display goes through this one formatter.
 */
const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatNaira(amountNgn: number): string {
  if (!Number.isSafeInteger(amountNgn)) {
    throw new TypeError(`Money must be a whole number of naira, got ${amountNgn}`);
  }
  return nairaFormatter.format(amountNgn);
}
