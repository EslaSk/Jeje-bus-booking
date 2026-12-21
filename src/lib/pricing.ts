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
