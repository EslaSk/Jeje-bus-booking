/** A bookable trip as shown in search results and on the trip page. */
export type TripListing = {
  tripId: string;
  departureAt: string; // ISO timestamp (UTC)
  pricePerSeatNgn: number; // whole naira
  routeId: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  distanceKm: number;
  vehicleTypeSlug: string;
  vehicleTypeName: string;
  amenities: string[];
  hasToilet: boolean;
  seatCount: number;
  seatsLeft: number;
};

/** Row shape returned by the search_trips and get_trip database functions. */
export type TripListingRow = {
  trip_id: string;
  departure_at: string;
  price_per_seat_ngn: number;
  route_id: string;
  origin: string;
  origin_terminal: string;
  destination: string;
  destination_terminal: string;
  distance_km: number;
  vehicle_type_slug: string;
  vehicle_type_name: string;
  amenities: string[] | null;
  has_toilet: boolean;
  seat_count: number;
  seats_left: number;
};

export function toTripListing(row: TripListingRow): TripListing {
  return {
    tripId: row.trip_id,
    departureAt: row.departure_at,
    pricePerSeatNgn: row.price_per_seat_ngn,
    routeId: row.route_id,
    origin: row.origin,
    originTerminal: row.origin_terminal,
    destination: row.destination,
    destinationTerminal: row.destination_terminal,
    distanceKm: row.distance_km,
    vehicleTypeSlug: row.vehicle_type_slug,
    vehicleTypeName: row.vehicle_type_name,
    amenities: row.amenities ?? [],
    hasToilet: row.has_toilet,
    seatCount: row.seat_count,
    seatsLeft: Math.max(0, row.seats_left),
  };
}

export type RouteSummary = {
  id: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  distanceKm: number;
  /** Planned driving time. */
  durationMinutes: number;
};

export type TripDay = {
  date: string; // YYYY-MM-DD, Lagos
  tripCount: number;
  minPriceNgn: number | null;
};

export type VehicleTypeSummary = {
  slug: string;
  name: string;
  seatCount: number;
  description: string;
  amenities: string[];
  /** Hired as a whole vehicle only (Prestige): never in seat search. */
  charterOnly: boolean;
};
