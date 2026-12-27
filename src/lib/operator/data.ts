import { cache } from "react";
import { formatShortDate, formatTime } from "../time";
import type { DailyStat } from "./dashboard";
import { DEFAULT_LIMITS, type ScheduledTrip, type ScheduleLimits } from "./schedule";
import { averageStars, type TripUpdate, type TripUpdateKind } from "../trip-status";
import { parseLayout, type OccupiedStatus, type SeatLayout } from "../seats";
import { createClient } from "../supabase/server";
import { isUuid } from "../trips";

/**
 * Reads for the operator console. Every call uses the operator's own session,
 * so row-level security and the operator_* functions decide what comes back.
 * Callers must have run requireOperator() first.
 */

class OperatorDataError extends Error {
  constructor(what: string, cause: { message: string }) {
    super(`Could not load ${what}: ${cause.message}`);
    this.name = "OperatorDataError";
  }
}

export type OperatorRoute = {
  id: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  distanceKm: number;
  /** Planned driving time, without breaks. */
  durationMinutes: number;
};

export type OperatorVehicleType = { id: string; slug: string; name: string; seatCount: number };

export type OperatorVehicle = {
  id: string;
  name: string;
  plateNumber: string;
  hasToilet: boolean;
  vehicleType: OperatorVehicleType;
};

export type OperatorTrip = {
  tripId: string;
  departureAt: string;
  pricePerSeatNgn: number;
  routeId: string;
  origin: string;
  destination: string;
  vehicleId: string;
  vehicleName: string;
  plateNumber: string;
  vehicleTypeName: string;
  vehicleTypeSlug: string;
  seatCount: number;
  seatsSold: number;
  seatsHeld: number;
  paidBookings: number;
  /** Null for staff: only owners see money. */
  revenueNgn: number | null;
};

export type DashboardStats = {
  day: string;
  tripsToday: number;
  seatsToday: number;
  seatsSoldToday: number;
  bookingsPaidToday: number;
  /** Null for staff: only owners see money. */
  revenueTodayNgn: number | null;
  liveHolds: number;
  upcomingTrips: number;
};

export type TripBooking = {
  bookingId: string;
  referenceCode: string;
  status: "held" | "paid";
  passengerName: string | null;
  phone: string | null;
  email: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  paymentMethod: string | null;
  amountPaidNgn: number | null;
  createdAt: string;
  tickets: { seatNumber: string; ticketNumber: string }[];
};

type RouteRow = {
  id: string;
  origin: string;
  origin_terminal: string;
  destination: string;
  destination_terminal: string;
  distance_km: number;
  duration_minutes: number;
};

const toRoute = (r: RouteRow): OperatorRoute => ({
  id: r.id,
  origin: r.origin,
  originTerminal: r.origin_terminal,
  destination: r.destination,
  destinationTerminal: r.destination_terminal,
  distanceKm: r.distance_km,
  durationMinutes: r.duration_minutes,
});

const ROUTE_COLUMNS = "id, origin, origin_terminal, destination, destination_terminal, distance_km, duration_minutes";

export const listRoutes = cache(async (): Promise<OperatorRoute[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("routes").select(ROUTE_COLUMNS).order("origin").order("destination");
  if (error) throw new OperatorDataError("routes", error);
  return (data as RouteRow[]).map(toRoute);
});

export const getRoute = cache(async (id: string): Promise<OperatorRoute | null> => {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("routes").select(ROUTE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new OperatorDataError("this route", error);
  return data ? toRoute(data as RouteRow) : null;
});

export const listVehicleTypes = cache(async (): Promise<OperatorVehicleType[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicle_types").select("id, slug, name, seat_count").order("seat_count");
  if (error) throw new OperatorDataError("vehicle types", error);
  return (data as { id: string; slug: string; name: string; seat_count: number }[]).map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    seatCount: t.seat_count,
  }));
});

/** Vehicle types that may have an on-board toilet (coaches only). */
export function toiletTypeIds(types: readonly OperatorVehicleType[]): string[] {
  return types.filter((t) => t.slug === "coach").map((t) => t.id);
}

type VehicleRow = {
  id: string;
  name: string;
  plate_number: string;
  has_toilet: boolean;
  vehicle_type_id: string;
};

async function vehiclesWithTypes(rows: VehicleRow[]): Promise<OperatorVehicle[]> {
  const types = new Map((await listVehicleTypes()).map((t) => [t.id, t]));
  return rows.flatMap((v) => {
    const vehicleType = types.get(v.vehicle_type_id);
    return vehicleType ? [{ id: v.id, name: v.name, plateNumber: v.plate_number, hasToilet: v.has_toilet, vehicleType }] : [];
  });
}

const VEHICLE_COLUMNS = "id, name, plate_number, has_toilet, vehicle_type_id";

export const listVehicles = cache(async (): Promise<OperatorVehicle[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicles").select(VEHICLE_COLUMNS).order("name");
  if (error) throw new OperatorDataError("vehicles", error);
  const vehicles = await vehiclesWithTypes(data as VehicleRow[]);
  return vehicles.sort(
    (a, b) => a.vehicleType.seatCount - b.vehicleType.seatCount || a.name.localeCompare(b.name, "en", { numeric: true }),
  );
});

export const getVehicle = cache(async (id: string): Promise<OperatorVehicle | null> => {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicles").select(VEHICLE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new OperatorDataError("this vehicle", error);
  return data ? ((await vehiclesWithTypes([data as VehicleRow]))[0] ?? null) : null;
});

/** How many trips use each route or vehicle, so the UI can explain why a delete is blocked. */
export async function countTripsUsing(column: "route_id" | "vehicle_id", id: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("trips").select("id", { count: "exact", head: true }).eq(column, id);
  if (error) throw new OperatorDataError("trip counts", error);
  return count ?? 0;
}

type TripRow = {
  trip_id: string;
  departure_at: string;
  price_per_seat_ngn: number;
  route_id: string;
  origin: string;
  destination: string;
  vehicle_id: string;
  vehicle_name: string;
  plate_number: string;
  vehicle_type_name: string;
  vehicle_type_slug: string;
  seat_count: number;
  seats_sold: number;
  seats_held: number;
  paid_bookings: number;
  revenue_ngn: number | string | null;
};

const toTrip = (t: TripRow): OperatorTrip => ({
  tripId: t.trip_id,
  departureAt: t.departure_at,
  pricePerSeatNgn: t.price_per_seat_ngn,
  routeId: t.route_id,
  origin: t.origin,
  destination: t.destination,
  vehicleId: t.vehicle_id,
  vehicleName: t.vehicle_name,
  plateNumber: t.plate_number,
  vehicleTypeName: t.vehicle_type_name,
  vehicleTypeSlug: t.vehicle_type_slug,
  seatCount: t.seat_count,
  seatsSold: t.seats_sold,
  seatsHeld: t.seats_held,
  paidBookings: t.paid_bookings,
  revenueNgn: t.revenue_ngn === null ? null : Number(t.revenue_ngn), // bigint arrives as a number or string; whole naira either way
});

/** Trips departing in [fromIso, toIso). */
export async function listTrips(fromIso: string, toIso: string): Promise<OperatorTrip[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_trip_list", { p_from: fromIso, p_to: toIso });
  if (error) throw new OperatorDataError("trips", error);
  return (data as TripRow[]).map(toTrip);
}

/** One trip with its totals. Looks it up by departure window, then by id. */
export const getOperatorTrip = cache(async (tripId: string): Promise<OperatorTrip | null> => {
  if (!isUuid(tripId)) return null;
  const supabase = await createClient();
  const { data: trip, error } = await supabase.from("trips").select("departure_at").eq("id", tripId).maybeSingle();
  if (error) throw new OperatorDataError("this trip", error);
  if (!trip) return null;
  const at = new Date(trip.departure_at as string);
  const rows = await listTrips(at.toISOString(), new Date(at.getTime() + 1000).toISOString());
  return rows.find((r) => r.tripId === tripId) ?? null;
});

export async function getDashboard(day: string): Promise<DashboardStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_dashboard", { p_day: day });
  if (error) throw new OperatorDataError("the dashboard", error);
  const d = data as Record<string, number | string>;
  return {
    day: String(d.day),
    tripsToday: Number(d.trips_today),
    seatsToday: Number(d.seats_today),
    seatsSoldToday: Number(d.seats_sold_today),
    bookingsPaidToday: Number(d.bookings_paid_today),
    revenueTodayNgn: d.revenue_today_ngn === null || d.revenue_today_ngn === undefined ? null : Number(d.revenue_today_ngn),
    liveHolds: Number(d.live_holds),
    upcomingTrips: Number(d.upcoming_trips),
  };
}

type TripBookingRow = {
  booking_id: string;
  reference_code: string;
  status: "held" | "paid";
  passenger_name: string | null;
  phone: string | null;
  email: string | null;
  expires_at: string | null;
  paid_at: string | null;
  payment_method: string | null;
  amount_paid_ngn: number | null;
  created_at: string;
  tickets: { seat_number: string; ticket_number: string }[];
};

export async function getTripBookings(tripId: string): Promise<TripBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_trip_bookings", { p_trip_id: tripId });
  if (error) throw new OperatorDataError("bookings", error);
  return (data as TripBookingRow[]).map((b) => ({
    bookingId: b.booking_id,
    referenceCode: b.reference_code,
    status: b.status,
    passengerName: b.passenger_name,
    phone: b.phone,
    email: b.email,
    expiresAt: b.expires_at,
    paidAt: b.paid_at,
    paymentMethod: b.payment_method,
    amountPaidNgn: b.amount_paid_ngn,
    createdAt: b.created_at,
    tickets: b.tickets.map((t) => ({ seatNumber: t.seat_number, ticketNumber: t.ticket_number })),
  }));
}

export type OperatorSeatMap = { layout: SeatLayout; hasToilet: boolean; occupied: { seatNumber: string; status: OccupiedStatus }[] };

/** Seat layout and status, from the same public function passengers use. */
export async function getOperatorSeatMap(tripId: string): Promise<OperatorSeatMap | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_seat_map", { p_trip_id: tripId, p_own_booking_id: null });
  if (error) throw new OperatorDataError("the seat map", error);
  if (!data) return null;
  const raw = data as { layout: unknown; has_toilet: boolean; occupied: { seat_number: string; status: OccupiedStatus }[] };
  return {
    layout: parseLayout(raw.layout),
    hasToilet: raw.has_toilet,
    occupied: raw.occupied.map((o) => ({ seatNumber: o.seat_number, status: o.status })),
  };
}

// --- Promo codes -------------------------------------------------------------------

export type OperatorPromo = {
  id: string;
  code: string;
  description: string;
  percent: number;
  startsAt: string;
  endsAt: string;
  maxUses: number | null;
  uses: number;
  active: boolean;
};

type PromoRow = {
  id: string;
  code: string;
  description: string;
  percent: number;
  starts_at: string;
  ends_at: string;
  max_uses: number | null;
  uses: number;
  active: boolean;
};

const PROMO_COLUMNS = "id, code, description, percent, starts_at, ends_at, max_uses, uses, active";

const toPromo = (r: PromoRow): OperatorPromo => ({
  id: r.id,
  code: r.code,
  description: r.description,
  percent: r.percent,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  maxUses: r.max_uses,
  uses: r.uses,
  active: r.active,
});

export async function listPromos(): Promise<OperatorPromo[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("promo_codes").select(PROMO_COLUMNS).order("starts_at", { ascending: false }).returns<PromoRow[]>();
  if (error) throw new OperatorDataError("promo codes", error);
  return (data ?? []).map(toPromo);
}

export async function getPromo(id: string): Promise<OperatorPromo | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("promo_codes").select(PROMO_COLUMNS).eq("id", id).maybeSingle<PromoRow>();
  if (error) throw new OperatorDataError("this promo code", error);
  return data ? toPromo(data) : null;
}

// --- Schedule settings and drivers ---------------------------------------------------

export async function getScheduleLimits(): Promise<ScheduleLimits> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("operator_settings")
    .select("max_continuous_driving_minutes, break_every_minutes, break_minutes, min_rest_minutes, max_daily_driving_minutes, vehicle_turnaround_minutes")
    .eq("id", 1)
    .maybeSingle<Record<string, number>>();
  if (error) throw new OperatorDataError("schedule settings", error);
  if (!data) return DEFAULT_LIMITS;
  return {
    maxContinuousDrivingMinutes: data.max_continuous_driving_minutes,
    breakEveryMinutes: data.break_every_minutes,
    breakMinutes: data.break_minutes,
    minRestMinutes: data.min_rest_minutes,
    maxDailyDrivingMinutes: data.max_daily_driving_minutes,
    vehicleTurnaroundMinutes: data.vehicle_turnaround_minutes,
  };
}

export type OperatorDriver = {
  id: string;
  fullName: string;
  phone: string;
  licenceNumber: string;
  yearsDriving: number;
  active: boolean;
};

type DriverRow = { id: string; full_name: string; phone: string; licence_number: string; years_driving: number; active: boolean };
const DRIVER_COLUMNS = "id, full_name, phone, licence_number, years_driving, active";
const toDriver = (r: DriverRow): OperatorDriver => ({
  id: r.id,
  fullName: r.full_name,
  phone: r.phone,
  licenceNumber: r.licence_number,
  yearsDriving: r.years_driving,
  active: r.active,
});

export const listDrivers = cache(async (): Promise<OperatorDriver[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("drivers").select(DRIVER_COLUMNS).order("full_name").returns<DriverRow[]>();
  if (error) throw new OperatorDataError("drivers", error);
  return (data ?? []).map(toDriver);
});

export async function getDriver(id: string): Promise<OperatorDriver | null> {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("drivers").select(DRIVER_COLUMNS).eq("id", id).maybeSingle<DriverRow>();
  if (error) throw new OperatorDataError("this driver", error);
  return data ? toDriver(data) : null;
}

type ScheduleRow = { id: string; departure_at: string; routes: { origin: string; destination: string; duration_minutes: number } };

/** Trips for one driver or vehicle around a time, in the shape the schedule checks need. */
export async function scheduledTripsFor(column: "driver_id" | "vehicle_id", id: string, aroundIso: string): Promise<ScheduledTrip[]> {
  const supabase = await createClient();
  const at = Date.parse(aroundIso);
  const { data, error } = await supabase
    .from("trips")
    .select("id, departure_at, routes!inner(origin, destination, duration_minutes)")
    .eq(column, id)
    .gte("departure_at", new Date(at - 2 * 86_400_000).toISOString())
    .lte("departure_at", new Date(at + 2 * 86_400_000).toISOString())
    .returns<ScheduleRow[]>();
  if (error) throw new OperatorDataError("the schedule", error);
  return (data ?? []).map((t) => ({
    tripId: t.id,
    departureAt: t.departure_at,
    drivingMinutes: t.routes.duration_minutes,
    label: `${t.routes.origin} → ${t.routes.destination} at ${formatTime(t.departure_at)} ${formatShortDate(t.departure_at)}`,
  }));
}

/** The driver on a trip, if one is assigned. */
export async function getTripDriver(tripId: string): Promise<OperatorDriver | null> {
  if (!isUuid(tripId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(`drivers(${DRIVER_COLUMNS})`)
    .eq("id", tripId)
    .maybeSingle<{ drivers: DriverRow | null }>();
  if (error) throw new OperatorDataError("this trip's driver", error);
  return data?.drivers ? toDriver(data.drivers) : null;
}

// --- Trip updates, ratings, waitlist ---------------------------------------------

export type OperatorTripUpdate = TripUpdate & { id: string; emailedAt: string | null };

export async function getTripUpdates(tripId: string): Promise<OperatorTripUpdate[]> {
  if (!isUuid(tripId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trip_updates")
    .select("id, kind, delay_minutes, message, created_at, emailed_at")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<{ id: string; kind: TripUpdateKind; delay_minutes: number | null; message: string | null; created_at: string; emailed_at: string | null }[]>();
  if (error) throw new OperatorDataError("trip updates", error);
  return (data ?? []).map((u) => ({ id: u.id, kind: u.kind, delayMinutes: u.delay_minutes, message: u.message, createdAt: u.created_at, emailedAt: u.emailed_at }));
}

export type TripFeedback = { average: number | null; count: number; comments: { stars: number; comment: string; createdAt: string }[]; waiting: number };

/** Ratings and waitlist size for one trip. */
export async function getTripFeedback(tripId: string): Promise<TripFeedback> {
  if (!isUuid(tripId)) return { average: null, count: 0, comments: [], waiting: 0 };
  const supabase = await createClient();
  const [ratings, waitlist] = await Promise.all([
    supabase.from("trip_ratings").select("stars, comment, created_at").eq("trip_id", tripId).order("created_at", { ascending: false }).limit(200),
    supabase.from("trip_waitlist").select("passenger_id", { count: "exact", head: true }).eq("trip_id", tripId).is("notified_at", null),
  ]);
  if (ratings.error) throw new OperatorDataError("ratings", ratings.error);
  const rows = (ratings.data ?? []) as { stars: number; comment: string | null; created_at: string }[];
  return {
    average: averageStars(rows.map((r) => r.stars)),
    count: rows.length,
    comments: rows.filter((r) => r.comment).slice(0, 5).map((r) => ({ stars: r.stars, comment: r.comment!, createdAt: r.created_at })),
    waiting: waitlist.count ?? 0,
  };
}

/** One row per Lagos day in [from, to]. Revenue is null for staff. */
export async function getDailyStats(from: string, to: string): Promise<DailyStat[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_daily_stats", { p_from: from, p_to: to });
  if (error) throw new OperatorDataError("the dashboard charts", error);
  return (
    (data ?? []) as {
      day: string;
      bookings_paid: number;
      seats_sold: number;
      cancellations: number;
      revenue_ngn: number | string | null;
      ratings: number;
      average_stars: number | string | null;
    }[]
  ).map((r) => ({
    day: r.day,
    bookingsPaid: r.bookings_paid,
    seatsSold: r.seats_sold,
    cancellations: r.cancellations,
    revenueNgn: r.revenue_ngn === null ? null : Number(r.revenue_ngn),
    ratings: r.ratings,
    averageStars: r.average_stars === null ? null : Number(r.average_stars),
  }));
}
