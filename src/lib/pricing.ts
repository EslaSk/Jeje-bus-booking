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

// --- Jeje Express parcels ----------------------------------------------------------

export const PARCEL_SIZES = ["small", "medium", "large"] as const;
export type ParcelSize = (typeof PARCEL_SIZES)[number];

/**
 * Size bands. `units` is how much hold space a parcel takes; each vehicle type
 * has a parcel capacity in the same units (database: vehicle_types.parcel_capacity).
 */
export const PARCEL_BANDS: Record<ParcelSize, { label: string; maxKg: number; dimensions: string; baseNgn: number; per100KmNgn: number; units: number }> = {
  small: { label: "Small", maxKg: 5, dimensions: "up to 30 × 30 × 30 cm", baseNgn: 2_000, per100KmNgn: 400, units: 1 },
  medium: { label: "Medium", maxKg: 15, dimensions: "up to 50 × 40 × 40 cm", baseNgn: 3_500, per100KmNgn: 700, units: 2 },
  large: { label: "Large", maxKg: 30, dimensions: "up to 80 × 60 × 50 cm", baseNgn: 6_000, per100KmNgn: 1_200, units: 4 },
};

export const PARCEL_FRAGILE_NGN = 1_500;
/** Optional cover: 1.5% of the declared value, at least ₦300. */
export const PARCEL_COVER_PERCENT_TENTHS = 15;
export const PARCEL_COVER_MIN_NGN = 300;
export const PARCEL_MAX_DECLARED_NGN = 500_000;

export type ParcelPrice = {
  size: ParcelSize;
  baseNgn: number;
  /** Per started 100 km of the route. */
  distanceNgn: number;
  fragileNgn: number;
  coverNgn: number;
  totalNgn: number;
};

/** The one place parcel prices are calculated. Whole naira only. */
export function calculateParcelPrice({
  size,
  weightKg,
  distanceKm,
  fragile = false,
  declaredValueNgn = 0,
}: {
  size: ParcelSize;
  weightKg: number;
  distanceKm: number;
  fragile?: boolean;
  declaredValueNgn?: number;
}): ParcelPrice {
  const band = PARCEL_BANDS[size];
  if (!band) throw new RangeError(`Unknown parcel size: ${size}`);
  if (!Number.isSafeInteger(weightKg) || weightKg < 1 || weightKg > band.maxKg) {
    throw new RangeError(`A ${size} parcel weighs 1 to ${band.maxKg} kg, got ${weightKg}`);
  }
  if (!Number.isSafeInteger(distanceKm) || distanceKm < 1) throw new RangeError(`Distance must be a positive whole number of km, got ${distanceKm}`);
  if (!Number.isSafeInteger(declaredValueNgn) || declaredValueNgn < 0 || declaredValueNgn > PARCEL_MAX_DECLARED_NGN) {
    throw new RangeError(`Declared value must be ₦0 to ₦${PARCEL_MAX_DECLARED_NGN}, got ${declaredValueNgn}`);
  }
  const distanceNgn = Math.ceil(distanceKm / 100) * band.per100KmNgn;
  const fragileNgn = fragile ? PARCEL_FRAGILE_NGN : 0;
  // Integer maths: tenths of a percent, rounded up to the next naira.
  const coverNgn = declaredValueNgn > 0 ? Math.max(PARCEL_COVER_MIN_NGN, Math.ceil((declaredValueNgn * PARCEL_COVER_PERCENT_TENTHS) / 1000)) : 0;
  return { size, baseNgn: band.baseNgn, distanceNgn, fragileNgn, coverNgn, totalNgn: band.baseNgn + distanceNgn + fragileNgn + coverNgn };
}

// ---------------------------------------------------------------------------
// Jeje Charter: hire a whole vehicle
// ---------------------------------------------------------------------------

/**
 * Whole-vehicle hire rates, per vehicle type slug. The outward leg is the
 * route distance times the per-km rate, never below the minimum. A return
 * trip costs 90% of the outward leg again, plus a charge for each night the
 * vehicle and driver wait between the two legs.
 */
export const CHARTER_RATES: Record<string, { baseNgn: number; perKmNgn: number; minimumNgn: number; perNightNgn: number }> = {
  comfort: { baseNgn: 0, perKmNgn: 650, minimumNgn: 80_000, perNightNgn: 35_000 },
  minibus: { baseNgn: 0, perKmNgn: 900, minimumNgn: 120_000, perNightNgn: 45_000 },
  coach: { baseNgn: 0, perKmNgn: 2_200, minimumNgn: 350_000, perNightNgn: 90_000 },
  // Prestige Sprinter: about ₦350k Abuja to Lagos and ₦150k Lagos to Ibadan. Drinks, snacks, welcome pack and meet & greet included.
  prestige: { baseNgn: 105_000, perKmNgn: 320, minimumNgn: 150_000, perNightNgn: 60_000 },
};
/** Prestige only: pickup at the customer's address and drop-off at another, per leg. */
export const PRESTIGE_DOOR_TO_DOOR_NGN = 15_000;
/** Jeje Concierge: yearly fee, and its discount on Prestige hires. */
export const CONCIERGE_PRICE_NGN = 250_000;
export const CONCIERGE_PRESTIGE_PERCENT = 10;
export const CHARTER_RETURN_PERCENT = 90;
export const CHARTER_MAX_NIGHTS = 7;

export type CharterPrice = {
  vehicleTypeSlug: string;
  outwardNgn: number;
  returnNgn: number;
  nights: number;
  waitingNgn: number;
  doorToDoorNgn: number;
  /** Jeje Concierge discount (Prestige only), already taken off the total. */
  discountNgn: number;
  totalNgn: number;
};

const toHundred = (n: number) => Math.round(n / 100) * 100;

/** The one place charter prices are calculated. Whole naira only. */
export function calculateCharterPrice({
  vehicleTypeSlug,
  distanceKm,
  returnTrip = false,
  nights = 0,
  doorToDoor = false,
  concierge = false,
}: {
  vehicleTypeSlug: string;
  distanceKm: number;
  returnTrip?: boolean;
  nights?: number;
  doorToDoor?: boolean;
  /** The customer is an active Jeje Concierge member. */
  concierge?: boolean;
}): CharterPrice {
  const rate = CHARTER_RATES[vehicleTypeSlug];
  if (!rate) throw new RangeError(`This vehicle type can't be chartered: ${vehicleTypeSlug}`);
  if (!Number.isSafeInteger(distanceKm) || distanceKm < 1) throw new RangeError(`Distance must be a positive whole number of km, got ${distanceKm}`);
  if (!Number.isSafeInteger(nights) || nights < 0 || nights > CHARTER_MAX_NIGHTS) throw new RangeError(`Nights must be 0 to ${CHARTER_MAX_NIGHTS}, got ${nights}`);
  if (!returnTrip && nights > 0) throw new RangeError("Only a return trip has nights between legs");
  if (doorToDoor && vehicleTypeSlug !== "prestige") throw new RangeError("Door-to-door is a Prestige service");
  const outwardNgn = toHundred(Math.max(rate.minimumNgn, rate.baseNgn + distanceKm * rate.perKmNgn));
  const returnNgn = returnTrip ? toHundred((outwardNgn * CHARTER_RETURN_PERCENT) / 100) : 0;
  const waitingNgn = nights * rate.perNightNgn;
  const doorToDoorNgn = doorToDoor ? (returnTrip ? 2 : 1) * PRESTIGE_DOOR_TO_DOOR_NGN : 0;
  const subtotal = outwardNgn + returnNgn + waitingNgn + doorToDoorNgn;
  const discountNgn = concierge && vehicleTypeSlug === "prestige" ? toHundred((subtotal * CONCIERGE_PRESTIGE_PERCENT) / 100) : 0;
  return { vehicleTypeSlug, outwardNgn, returnNgn, nights, waitingNgn, doorToDoorNgn, discountNgn, totalNgn: subtotal - discountNgn };
}
