import { createPublicClient } from "../supabase/public";
import { createClient } from "../supabase/server";
import type { CharterStatus } from "./charters";

/** Jeje Charter reads. Availability is public; charter details only for the customer or operators (RLS). */

export type Charter = {
  id: string;
  code: string;
  status: CharterStatus;
  vehicleType: { id: string; slug: string; name: string; seatCount: number };
  origin: string;
  destination: string;
  distanceKm: number;
  pickupAt: string;
  returnAt: string | null;
  endsAt: string;
  nights: number;
  passengerCount: number;
  pickupPoint: string;
  doorToDoor: boolean;
  dropoffPoint: string | null;
  contactName: string;
  contactPhone: string;
  notes: string | null;
  priceNgn: number;
  expiresAt: string | null;
  paidAt: string | null;
  vehicleId: string | null;
  driverId: string | null;
  createdAt: string;
};

type CharterRow = {
  id: string;
  code: string;
  status: CharterStatus;
  origin: string;
  destination: string;
  distance_km: number;
  pickup_at: string;
  return_at: string | null;
  ends_at: string;
  nights: number;
  passenger_count: number;
  pickup_point: string;
  door_to_door: boolean;
  dropoff_point: string | null;
  contact_name: string;
  contact_phone: string;
  notes: string | null;
  price_ngn: number;
  expires_at: string | null;
  paid_at: string | null;
  vehicle_id: string | null;
  driver_id: string | null;
  created_at: string;
  vehicle_types: { id: string; slug: string; name: string; seat_count: number };
};

export const CHARTER_COLUMNS =
  "id, code, status, origin, destination, distance_km, pickup_at, return_at, ends_at, nights, passenger_count, pickup_point, door_to_door, dropoff_point, contact_name, contact_phone, notes, price_ngn, expires_at, paid_at, vehicle_id, driver_id, created_at, vehicle_types!inner(id, slug, name, seat_count)";

/** Call after `await io()`: an unpaid charter past its 30 minutes reads as expired. */
export function toCharter(r: CharterRow): Charter {
  const expired = r.status === "pending" && r.expires_at !== null && Date.parse(r.expires_at) <= Date.now();
  return {
    id: r.id,
    code: r.code,
    status: expired ? "expired" : r.status,
    vehicleType: { id: r.vehicle_types.id, slug: r.vehicle_types.slug, name: r.vehicle_types.name, seatCount: r.vehicle_types.seat_count },
    origin: r.origin,
    destination: r.destination,
    distanceKm: r.distance_km,
    pickupAt: r.pickup_at,
    returnAt: r.return_at,
    endsAt: r.ends_at,
    nights: r.nights,
    passengerCount: r.passenger_count,
    pickupPoint: r.pickup_point,
    doorToDoor: r.door_to_door,
    dropoffPoint: r.dropoff_point,
    contactName: r.contact_name,
    contactPhone: r.contact_phone,
    notes: r.notes,
    priceNgn: r.price_ngn,
    expiresAt: r.expires_at,
    paidAt: r.paid_at,
    vehicleId: r.vehicle_id,
    driverId: r.driver_id,
    createdAt: r.created_at,
  };
}

/** How many vehicles of a type are free to hire for the window. */
export async function charterVehiclesFree(vehicleTypeSlug: string, startIso: string, endIso: string): Promise<number> {
  const { data, error } = await createPublicClient().rpc("charter_vehicles_free", { p_vehicle_type_slug: vehicleTypeSlug, p_start: startIso, p_end: endIso });
  if (error) throw new Error(`Could not check charter availability: ${error.message}`);
  return Number(data ?? 0);
}

export async function getCharter(code: string): Promise<Charter | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("charters").select(CHARTER_COLUMNS).eq("code", code).maybeSingle<CharterRow>();
  if (error) throw new Error(`Could not load this charter: ${error.message}`);
  return data ? toCharter(data) : null;
}

export async function listMyCharters(userId: string): Promise<Charter[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("charters")
    .select(CHARTER_COLUMNS)
    .eq("customer_id", userId)
    .neq("status", "expired")
    .order("pickup_at", { ascending: false })
    .limit(30)
    .returns<CharterRow[]>();
  if (error) throw new Error(`Could not load your charters: ${error.message}`);
  return (data ?? []).map(toCharter).filter((c) => c.status !== "expired");
}

/** Operator list: paid, confirmed and recent charters picking up from `fromIso`. */
export async function listChartersForOperator(fromIso: string): Promise<Charter[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("charters")
    .select(CHARTER_COLUMNS)
    .in("status", ["paid", "confirmed", "completed", "cancelled"])
    .gte("ends_at", fromIso)
    .order("pickup_at")
    .limit(200)
    .returns<CharterRow[]>();
  if (error) throw new Error(`Could not load charters: ${error.message}`);
  return (data ?? []).map(toCharter);
}

export type CharterCrew = { vehicleName: string; plateNumber: string; driverFirstName: string; driverYears: number };

export async function getCharterCrew(code: string): Promise<CharterCrew | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("charter_crew", { p_code: code });
  if (error) throw new Error(`Could not load the crew: ${error.message}`);
  if (!data) return null;
  const d = data as Record<string, string | number>;
  return { vehicleName: String(d.vehicle_name), plateNumber: String(d.plate_number), driverFirstName: String(d.driver_first_name), driverYears: Number(d.driver_years) };
}
