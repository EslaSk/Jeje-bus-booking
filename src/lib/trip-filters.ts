import { partOfDay, type PartOfDay } from "./time";
import type { TripListing } from "./types";

export type TripSort = "departure" | "price" | "seats";

export type TripFilters = {
  vehicleTypes: string[]; // vehicle type slugs; empty = all
  partsOfDay: PartOfDay[]; // empty = all
  sort: TripSort;
};

export const DEFAULT_FILTERS: TripFilters = { vehicleTypes: [], partsOfDay: [], sort: "departure" };

/** "Few seats left": 5 or fewer, or under a fifth of the vehicle. */
export function isLowAvailability(trip: Pick<TripListing, "seatsLeft" | "seatCount">): boolean {
  return trip.seatsLeft > 0 && (trip.seatsLeft <= 5 || trip.seatsLeft / trip.seatCount < 0.2);
}

/** Filters and sorts trips. Sold-out trips always sink to the bottom. Does not mutate the input. */
export function applyTripFilters(trips: readonly TripListing[], filters: TripFilters): TripListing[] {
  const byDeparture = (a: TripListing, b: TripListing) => a.departureAt.localeCompare(b.departureAt);
  const comparators: Record<TripSort, (a: TripListing, b: TripListing) => number> = {
    departure: byDeparture,
    price: (a, b) => a.pricePerSeatNgn - b.pricePerSeatNgn || byDeparture(a, b),
    seats: (a, b) => b.seatsLeft - a.seatsLeft || byDeparture(a, b),
  };

  return trips
    .filter((t) => filters.vehicleTypes.length === 0 || filters.vehicleTypes.includes(t.vehicleTypeSlug))
    .filter((t) => filters.partsOfDay.length === 0 || filters.partsOfDay.includes(partOfDay(t.departureAt)))
    .sort((a, b) => {
      const soldOut = Number(a.seatsLeft === 0) - Number(b.seatsLeft === 0);
      return soldOut || comparators[filters.sort](a, b);
    });
}
