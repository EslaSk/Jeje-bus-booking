import { describe, expect, it } from "vitest";
import { applyTripFilters, DEFAULT_FILTERS, isLowAvailability } from "./trip-filters";
import type { TripListing } from "./types";

function trip(overrides: Partial<TripListing>): TripListing {
  return {
    tripId: "t",
    departureAt: "2026-12-22T05:00:00Z",
    pricePerSeatNgn: 5000,
    routeId: "r",
    origin: "Lagos",
    originTerminal: "Ojota Terminal",
    destination: "Ibadan",
    destinationTerminal: "Iwo Road Terminal",
    distanceKm: 128,
    vehicleTypeSlug: "minibus",
    vehicleTypeName: "Standard minibus",
    amenities: [],
    hasToilet: false,
    seatCount: 18,
    seatsLeft: 10,
    ...overrides,
  };
}

const early = trip({ tripId: "early", departureAt: "2026-12-22T06:00:00Z", pricePerSeatNgn: 5000, seatsLeft: 4 });
const comfort = trip({
  tripId: "comfort",
  departureAt: "2026-12-22T08:00:00Z",
  pricePerSeatNgn: 12000,
  vehicleTypeSlug: "comfort",
  seatCount: 7,
  seatsLeft: 6,
});
const soldOut = trip({ tripId: "sold-out", departureAt: "2026-12-22T04:00:00Z", pricePerSeatNgn: 4000, seatsLeft: 0 });
const evening = trip({ tripId: "evening", departureAt: "2026-12-22T17:00:00Z", pricePerSeatNgn: 5000, seatsLeft: 15 });
const all = [evening, comfort, soldOut, early];
const ids = (trips: TripListing[]) => trips.map((t) => t.tripId);

describe("applyTripFilters", () => {
  it("sorts by departure by default with sold-out trips last", () => {
    expect(ids(applyTripFilters(all, DEFAULT_FILTERS))).toEqual(["early", "comfort", "evening", "sold-out"]);
  });

  it("sorts by price, breaking ties by departure", () => {
    expect(ids(applyTripFilters(all, { ...DEFAULT_FILTERS, sort: "price" }))).toEqual([
      "early",
      "evening",
      "comfort",
      "sold-out",
    ]);
  });

  it("sorts by most seats left", () => {
    expect(ids(applyTripFilters(all, { ...DEFAULT_FILTERS, sort: "seats" }))).toEqual([
      "evening",
      "comfort",
      "early",
      "sold-out",
    ]);
  });

  it("filters by vehicle type and part of day together", () => {
    expect(ids(applyTripFilters(all, { ...DEFAULT_FILTERS, vehicleTypes: ["comfort"] }))).toEqual(["comfort"]);
    expect(ids(applyTripFilters(all, { ...DEFAULT_FILTERS, partsOfDay: ["evening"] }))).toEqual(["evening"]);
    expect(applyTripFilters(all, { ...DEFAULT_FILTERS, vehicleTypes: ["comfort"], partsOfDay: ["evening"] })).toEqual(
      [],
    );
  });

  it("does not mutate its input", () => {
    const copy = [...all];
    applyTripFilters(all, { ...DEFAULT_FILTERS, sort: "price" });
    expect(all).toEqual(copy);
  });
});

describe("isLowAvailability", () => {
  it("flags 5 or fewer seats, or under 20% of the vehicle", () => {
    expect(isLowAvailability({ seatsLeft: 5, seatCount: 50 })).toBe(true);
    expect(isLowAvailability({ seatsLeft: 9, seatCount: 50 })).toBe(true);
    expect(isLowAvailability({ seatsLeft: 10, seatCount: 50 })).toBe(false);
    expect(isLowAvailability({ seatsLeft: 0, seatCount: 50 })).toBe(false);
  });
});
