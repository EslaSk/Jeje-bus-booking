import { cache } from "react";
import { parseLayout, type OccupiedStatus, type SeatLayout } from "./seats";
import { createPublicClient } from "./supabase/public";
import {
  toTripListing,
  type RouteSummary,
  type TripDay,
  type TripListing,
  type TripListingRow,
  type VehicleTypeSummary,
} from "./types";

/** Server-side reads for search and trip pages. Each call is a fresh read (no caching): seat counts change constantly. */

class DataError extends Error {
  constructor(what: string, cause: { message: string }) {
    super(`Could not load ${what}: ${cause.message}`);
    this.name = "DataError";
  }
}

export const getRoutes = cache(async (): Promise<RouteSummary[]> => {
  const { data, error } = await createPublicClient()
    .from("routes")
    .select("id, origin, origin_terminal, destination, destination_terminal, distance_km, duration_minutes")
    .order("origin")
    .order("destination");
  if (error) throw new DataError("routes", error);
  return data.map((r) => ({
    id: r.id,
    origin: r.origin,
    originTerminal: r.origin_terminal,
    destination: r.destination,
    destinationTerminal: r.destination_terminal,
    distanceKm: r.distance_km,
    durationMinutes: r.duration_minutes,
  }));
});

export const getVehicleTypes = cache(async (): Promise<VehicleTypeSummary[]> => {
  const { data, error } = await createPublicClient()
    .from("vehicle_types")
    .select("slug, name, seat_count, description, amenities, charter_only")
    .order("seat_count");
  if (error) throw new DataError("vehicle types", error);
  return data.map((v) => ({
    slug: v.slug,
    name: v.name,
    seatCount: v.seat_count,
    description: v.description,
    amenities: v.amenities ?? [],
    charterOnly: Boolean(v.charter_only),
  }));
});

/** The vehicle types that run the timetable (seat search, home page). */
export async function getScheduledVehicleTypes(): Promise<VehicleTypeSummary[]> {
  return (await getVehicleTypes()).filter((t) => !t.charterOnly);
}

export type RoutePair = { origin: string; destination: string };

/**
 * For each vehicle type slug, the routes it runs on in the coming days. Used to
 * point passengers to a route that has the vehicle they want.
 * Call after `await io()`: it reads the current time.
 */
export async function getRoutesByVehicleType(): Promise<Record<string, RoutePair[]>> {
  const { data, error } = await createPublicClient()
    .from("trips")
    .select("routes!inner(origin, destination), vehicles!inner(vehicle_types!inner(slug))")
    .gte("departure_at", new Date().toISOString())
    .limit(5000);
  if (error) throw new DataError("routes by vehicle", error);
  const rows = data as unknown as {
    routes: RoutePair;
    vehicles: { vehicle_types: { slug: string } };
  }[];
  const bySlug = new Map<string, Map<string, RoutePair>>();
  for (const row of rows) {
    const slug = row.vehicles.vehicle_types.slug;
    const key = `${row.routes.origin}→${row.routes.destination}`;
    if (!bySlug.has(slug)) bySlug.set(slug, new Map());
    bySlug.get(slug)!.set(key, { origin: row.routes.origin, destination: row.routes.destination });
  }
  return Object.fromEntries(
    [...bySlug].map(([slug, routes]) => [
      slug,
      [...routes.values()].sort((a, b) => a.origin.localeCompare(b.origin) || a.destination.localeCompare(b.destination)),
    ]),
  );
}

export async function searchTrips(from: string, to: string, date: string): Promise<TripListing[]> {
  const { data, error } = await createPublicClient().rpc("search_trips", {
    p_origin: from,
    p_destination: to,
    p_date: date,
  });
  if (error) throw new DataError("trips", error);
  return (data as TripListingRow[]).map(toTripListing);
}

export async function getTripDays(from: string, to: string, start: string, days: number): Promise<TripDay[]> {
  const { data, error } = await createPublicClient().rpc("search_trip_days", {
    p_origin: from,
    p_destination: to,
    p_start: start,
    p_days: days,
  });
  if (error) throw new DataError("travel dates", error);
  return (data as { travel_date: string; trip_count: number; min_price_ngn: number | null }[]).map((d) => ({
    date: d.travel_date,
    tripCount: d.trip_count,
    minPriceNgn: d.min_price_ngn,
  }));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Returns null for an unknown or malformed trip id. */
export const getTrip = cache(async (tripId: string): Promise<TripListing | null> => {
  if (!UUID.test(tripId)) return null;
  const { data, error } = await createPublicClient().rpc("get_trip", { p_trip_id: tripId });
  if (error) throw new DataError("this trip", error);
  const rows = data as TripListingRow[];
  return rows.length ? toTripListing(rows[0]) : null;
});

export type TripSeatMap = {
  layout: SeatLayout;
  hasToilet: boolean;
  occupied: { seatNumber: string; status: OccupiedStatus }[];
  /** Seats in the viewer's own live hold on this trip (shown as selected, not held). */
  ownSeats: string[];
};

/**
 * Layout plus held and taken seats for one trip. Returns null for an unknown trip id.
 * `ownBookingId` comes from the hold cookie; its seats are reported as the viewer's own.
 */
export async function getSeatMap(tripId: string, ownBookingId?: string | null): Promise<TripSeatMap | null> {
  if (!UUID.test(tripId)) return null;
  const { data, error } = await createPublicClient().rpc("get_seat_map", {
    p_trip_id: tripId,
    p_own_booking_id: ownBookingId && UUID.test(ownBookingId) ? ownBookingId : null,
  });
  if (error) throw new DataError("the seat map", error);
  if (!data) return null;
  const raw = data as {
    layout: unknown;
    has_toilet: boolean;
    occupied: { seat_number: string; status: OccupiedStatus }[];
    own_seats?: string[];
  };
  return {
    layout: parseLayout(raw.layout),
    hasToilet: raw.has_toilet,
    occupied: raw.occupied.map((o) => ({ seatNumber: o.seat_number, status: o.status })),
    ownSeats: raw.own_seats ?? [],
  };
}
