/**
 * The one place booking totals are calculated. Whole naira only.
 * Total = number of selected seats × the trip's price per seat.
 */
export type PriceBreakdown = {
  seats: number;
  pricePerSeatNgn: number;
  totalNgn: number;
};

export function calculateTotal(seatCount: number, pricePerSeatNgn: number): PriceBreakdown {
  if (!Number.isSafeInteger(seatCount) || seatCount < 0) {
    throw new RangeError(`Seat count must be a whole number of 0 or more, got ${seatCount}`);
  }
  if (!Number.isSafeInteger(pricePerSeatNgn) || pricePerSeatNgn <= 0) {
    throw new RangeError(`Price per seat must be a positive whole number of naira, got ${pricePerSeatNgn}`);
  }
  const totalNgn = seatCount * pricePerSeatNgn;
  if (!Number.isSafeInteger(totalNgn)) throw new RangeError("Total is too large");
  return { seats: seatCount, pricePerSeatNgn, totalNgn };
}

/** Loyalty and promo discounts together never take off more than this. */
export const MAX_COMBINED_DISCOUNT_PERCENT = 20;

export type BookingPrice = {
  seats: number;
  pricePerSeatNgn: number;
  /** seats × price per seat, before anything comes off. */
  subtotalNgn: number;
  /**
   * Refer-a-friend upgrade: one seat on a Comfort ride is charged at the
   * route's minibus/coach fare. This is how much that saves.
   */
  upgradeDiscountNgn: number;
  loyaltyPercent: number;
  promoPercent: number;
  /** loyalty + promo, capped at 20%. */
  discountPercent: number;
  /** The percentage discount, in naira (rounded down, so never over the cap). */
  discountNgn: number;
  totalNgn: number;
};

function wholePercent(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > 100) {
    throw new RangeError(`${label} must be a whole percent from 0 to 100, got ${value}`);
  }
  return value;
}

/**
 * The full price of a booking. The upgrade comes off first, then the loyalty
 * and promo percentages (added together, capped at 20%) come off the rest.
 */
export function calculateBookingPrice({
  seats,
  pricePerSeatNgn,
  loyaltyPercent = 0,
  promoPercent = 0,
  upgradeSeatPriceNgn = null,
}: {
  seats: number;
  pricePerSeatNgn: number;
  loyaltyPercent?: number;
  promoPercent?: number;
  /** The fare one seat is charged at when a free upgrade is used, or null for no upgrade. */
  upgradeSeatPriceNgn?: number | null;
}): BookingPrice {
  const { totalNgn: subtotalNgn } = calculateTotal(seats, pricePerSeatNgn);
  wholePercent(loyaltyPercent, "Loyalty discount");
  wholePercent(promoPercent, "Promo discount");

  let upgradeDiscountNgn = 0;
  if (upgradeSeatPriceNgn !== null && seats > 0) {
    if (!Number.isSafeInteger(upgradeSeatPriceNgn) || upgradeSeatPriceNgn <= 0) {
      throw new RangeError(`Upgrade fare must be a positive whole number of naira, got ${upgradeSeatPriceNgn}`);
    }
    upgradeDiscountNgn = Math.max(0, pricePerSeatNgn - upgradeSeatPriceNgn);
  }

  const discountPercent = Math.min(MAX_COMBINED_DISCOUNT_PERCENT, loyaltyPercent + promoPercent);
  const afterUpgrade = subtotalNgn - upgradeDiscountNgn;
  const discountNgn = Math.floor((afterUpgrade * discountPercent) / 100);

  return {
    seats,
    pricePerSeatNgn,
    subtotalNgn,
    upgradeDiscountNgn,
    loyaltyPercent,
    promoPercent,
    discountPercent,
    discountNgn,
    totalNgn: afterUpgrade - discountNgn,
  };
}
