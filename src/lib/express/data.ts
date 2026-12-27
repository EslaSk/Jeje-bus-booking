import { createPublicClient } from "../supabase/public";
import { createClient } from "../supabase/server";
import type { ParcelSize } from "../pricing";
import type { ParcelStatus } from "./parcels";

/** Jeje Express reads. Trip lists and tracking are public; parcel details only for the sender or operators (RLS). */

export type ParcelTrip = {
  tripId: string;
  departureAt: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  distanceKm: number;
  durationMinutes: number;
  vehicleTypeName: string;
  vehicleTypeSlug: string;
  unitsLeft: number;
};

type ParcelTripRow = {
  trip_id: string;
  departure_at: string;
  origin: string;
  origin_terminal: string;
  destination: string;
  destination_terminal: string;
  distance_km: number;
  duration_minutes: number;
  vehicle_type_name: string;
  vehicle_type_slug: string;
  units_left: number;
};

/** Departures from `from` to `to` in the next `days` days that take parcels. */
export async function getParcelTrips(from: string, to: string, days = 7): Promise<ParcelTrip[]> {
  const now = Date.now();
  const { data, error } = await createPublicClient().rpc("parcel_trips", {
    p_origin: from,
    p_destination: to,
    p_from: new Date(now).toISOString(),
    p_to: new Date(now + days * 86_400_000).toISOString(),
  });
  if (error) throw new Error(`Could not load departures: ${error.message}`);
  return ((data ?? []) as ParcelTripRow[]).map((t) => ({
    tripId: t.trip_id,
    departureAt: t.departure_at,
    origin: t.origin,
    originTerminal: t.origin_terminal,
    destination: t.destination,
    destinationTerminal: t.destination_terminal,
    distanceKm: t.distance_km,
    durationMinutes: t.duration_minutes,
    vehicleTypeName: t.vehicle_type_name,
    vehicleTypeSlug: t.vehicle_type_slug,
    unitsLeft: t.units_left,
  }));
}

export type Parcel = {
  id: string;
  code: string;
  status: ParcelStatus;
  size: ParcelSize;
  weightKg: number;
  fragile: boolean;
  declaredValueNgn: number;
  contents: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  priceNgn: number;
  coverNgn: number;
  collectionCode: string;
  expiresAt: string | null;
  paidAt: string | null;
  paymentMethod: string | null;
  droppedOffAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  collectedAt: string | null;
  createdAt: string;
  trip: { id: string; departureAt: string; origin: string; originTerminal: string; destination: string; destinationTerminal: string; durationMinutes: number };
};

type ParcelRow = {
  id: string;
  code: string;
  status: ParcelStatus;
  size: ParcelSize;
  weight_kg: number;
  fragile: boolean;
  declared_value_ngn: number;
  contents: string;
  sender_name: string;
  sender_phone: string;
  receiver_name: string;
  receiver_phone: string;
  price_ngn: number;
  cover_ngn: number;
  collection_code: string;
  expires_at: string | null;
  paid_at: string | null;
  payment_method: string | null;
  dropped_off_at: string | null;
  departed_at: string | null;
  arrived_at: string | null;
  collected_at: string | null;
  created_at: string;
  trips: {
    id: string;
    departure_at: string;
    routes: { origin: string; origin_terminal: string; destination: string; destination_terminal: string; duration_minutes: number };
  };
};

export const PARCEL_COLUMNS =
  "id, code, status, size, weight_kg, fragile, declared_value_ngn, contents, sender_name, sender_phone, receiver_name, receiver_phone, price_ngn, cover_ngn, collection_code, expires_at, paid_at, payment_method, dropped_off_at, departed_at, arrived_at, collected_at, created_at, trips!inner(id, departure_at, routes!inner(origin, origin_terminal, destination, destination_terminal, duration_minutes))";

export function toParcel(r: ParcelRow): Parcel {
  const expired = r.status === "pending" && r.expires_at !== null && Date.parse(r.expires_at) <= Date.now();
  return {
    id: r.id,
    code: r.code,
    status: expired ? "expired" : r.status,
    size: r.size,
    weightKg: r.weight_kg,
    fragile: r.fragile,
    declaredValueNgn: r.declared_value_ngn,
    contents: r.contents,
    senderName: r.sender_name,
    senderPhone: r.sender_phone,
    receiverName: r.receiver_name,
    receiverPhone: r.receiver_phone,
    priceNgn: r.price_ngn,
    coverNgn: r.cover_ngn,
    collectionCode: r.collection_code,
    expiresAt: r.expires_at,
    paidAt: r.paid_at,
    paymentMethod: r.payment_method,
    droppedOffAt: r.dropped_off_at,
    departedAt: r.departed_at,
    arrivedAt: r.arrived_at,
    collectedAt: r.collected_at,
    createdAt: r.created_at,
    trip: {
      id: r.trips.id,
      departureAt: r.trips.departure_at,
      origin: r.trips.routes.origin,
      originTerminal: r.trips.routes.origin_terminal,
      destination: r.trips.routes.destination,
      destinationTerminal: r.trips.routes.destination_terminal,
      durationMinutes: r.trips.routes.duration_minutes,
    },
  };
}

/** A parcel the signed-in user may see (their own, or any for operators). */
export async function getParcel(code: string): Promise<Parcel | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("parcels").select(PARCEL_COLUMNS).eq("code", code).maybeSingle<ParcelRow>();
  if (error) throw new Error(`Could not load this parcel: ${error.message}`);
  return data ? toParcel(data) : null;
}

export async function listMyParcels(userId: string): Promise<Parcel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parcels")
    .select(PARCEL_COLUMNS)
    .eq("sender_id", userId)
    .in("status", ["paid", "dropped_off", "in_transit", "arrived", "collected", "pending"])
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<ParcelRow[]>();
  if (error) throw new Error(`Could not load your parcels: ${error.message}`);
  return (data ?? []).map(toParcel).filter((p) => p.status !== "expired");
}

/** Operator list: parcels on trips departing in [fromIso, toIso). */
export async function listParcelsForOperator(fromIso: string, toIso: string): Promise<Parcel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parcels")
    .select(PARCEL_COLUMNS)
    .in("status", ["paid", "dropped_off", "in_transit", "arrived", "collected"])
    .gte("trips.departure_at", fromIso)
    .lt("trips.departure_at", toIso)
    .order("created_at")
    .limit(500)
    .returns<ParcelRow[]>();
  if (error) throw new Error(`Could not load parcels: ${error.message}`);
  return (data ?? []).map(toParcel).sort((a, b) => Date.parse(a.trip.departureAt) - Date.parse(b.trip.departureAt));
}

export type TrackedParcel = {
  code: string;
  status: ParcelStatus;
  size: ParcelSize;
  fragile: boolean;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  departureAt: string;
  durationMinutes: number;
  paidAt: string | null;
  droppedOffAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  collectedAt: string | null;
  receiverPhoneLast3: string;
};

export async function trackParcel(code: string): Promise<TrackedParcel | null> {
  const { data, error } = await createPublicClient().rpc("track_parcel", { p_code: code });
  if (error) throw new Error(`Could not track this parcel: ${error.message}`);
  if (!data) return null;
  const d = data as Record<string, string | number | boolean | null>;
  return {
    code: String(d.code),
    status: d.status as ParcelStatus,
    size: d.size as ParcelSize,
    fragile: Boolean(d.fragile),
    origin: String(d.origin),
    originTerminal: String(d.origin_terminal),
    destination: String(d.destination),
    destinationTerminal: String(d.destination_terminal),
    departureAt: String(d.departure_at),
    durationMinutes: Number(d.duration_minutes),
    paidAt: (d.paid_at as string) ?? null,
    droppedOffAt: (d.dropped_off_at as string) ?? null,
    departedAt: (d.departed_at as string) ?? null,
    arrivedAt: (d.arrived_at as string) ?? null,
    collectedAt: (d.collected_at as string) ?? null,
    receiverPhoneLast3: String(d.receiver_phone_last3),
  };
}

/** Operator list: every parcel waiting at a terminal for its receiver. */
export async function listParcelsAwaitingCollection(): Promise<Parcel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parcels")
    .select(PARCEL_COLUMNS)
    .eq("status", "arrived")
    .order("arrived_at")
    .limit(500)
    .returns<ParcelRow[]>();
  if (error) throw new Error(`Could not load parcels: ${error.message}`);
  return (data ?? []).map(toParcel);
}
