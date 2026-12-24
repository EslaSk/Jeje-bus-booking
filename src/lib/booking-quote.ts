import { loyaltyTrips } from "./account";
import { getPassengerSession } from "./auth/passenger";
import { type Booking, listAccountBookings } from "./bookings";
import { computeLoyalty, type LoyaltySummary } from "./loyalty";
import { type BookingPrice, calculateBookingPrice } from "./pricing";
import { createClient } from "./supabase/server";

/**
 * What a held booking costs the signed-in passenger right now, worked out on
 * the server with the one pricing function. The payment page shows it and
 * completePayment recomputes it, so the browser never decides the price.
 */
export type BookingQuote = {
  price: BookingPrice;
  loyalty: LoyaltySummary | null;
  promo: Booking["promo"];
  /** Free Comfort upgrades left from referring friends. */
  upgradeCredits: number;
  upgradeApplied: boolean;
};

export type Referrals = { invited: number; earned: number; used: number; available: number };

export async function getMyReferrals(): Promise<Referrals> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_referrals");
  if (error) throw new Error(`Could not load your referrals: ${error.message}`);
  return (data as Referrals | null) ?? { invited: 0, earned: 0, used: 0, available: 0 };
}

export async function quoteBooking(booking: Booking, now: Date = new Date()): Promise<BookingQuote> {
  const seats = booking.tickets.length;
  const pricePerSeatNgn = booking.trip.pricePerSeatNgn;
  const session = await getPassengerSession();
  const own = session.status === "passenger" && booking.passengerId === session.profile.userId;

  if (!own) {
    return {
      price: calculateBookingPrice({ seats, pricePerSeatNgn, promoPercent: booking.promo?.percent ?? 0 }),
      loyalty: null,
      promo: booking.promo,
      upgradeCredits: 0,
      upgradeApplied: false,
    };
  }

  const [history, referrals] = await Promise.all([listAccountBookings(session.profile.userId), getMyReferrals()]);
  const loyalty = computeLoyalty({
    signupAt: session.profile.memberSince,
    trips: loyaltyTrips(history.filter((b) => b.bookingId !== booking.bookingId)),
    now,
  });

  let upgradeSeatPriceNgn: number | null = null;
  if (referrals.available > 0 && booking.trip.vehicleTypeSlug === "comfort") {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("upgrade_seat_price", { p_trip_id: booking.trip.id });
    if (error) console.error("upgrade_seat_price failed:", error.message);
    else if (typeof data === "number" && data < pricePerSeatNgn) upgradeSeatPriceNgn = data;
  }

  const price = calculateBookingPrice({
    seats,
    pricePerSeatNgn,
    loyaltyPercent: loyalty.percent,
    promoPercent: booking.promo?.percent ?? 0,
    upgradeSeatPriceNgn,
  });
  return {
    price,
    loyalty,
    promo: booking.promo,
    upgradeCredits: referrals.available,
    upgradeApplied: price.upgradeDiscountNgn > 0,
  };
}
