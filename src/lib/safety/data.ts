import { createPublicClient } from "../supabase/public";
import { createClient } from "../supabase/server";
import { parseLiveTrip, type LiveTrip } from "../trip-live";

/** Trip safety reads. Each RPC checks who may see what; nothing here trusts the browser. */

export async function getMyTripLive(reference: string): Promise<LiveTrip | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_trip_live", { p_reference: reference });
  if (error) throw new Error(`Could not load the live trip: ${error.message}`);
  return parseLiveTrip(data);
}

export async function getSharedTrip(token: string): Promise<LiveTrip | null> {
  if (!/^[0-9a-f]{32}$/i.test(token)) return null;
  const { data, error } = await createPublicClient().rpc("shared_trip", { p_token: token.toLowerCase() });
  if (error) throw new Error(`Could not load the shared trip: ${error.message}`);
  return parseLiveTrip(data);
}

export type TripShare = { token: string; expiresAt: string };

/** The passenger's working share link for a booking, if any (newest). */
export async function getActiveShare(bookingId: string): Promise<TripShare | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trip_shares")
    .select("token, expires_at")
    .eq("booking_id", bookingId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ token: string; expires_at: string }>();
  if (error) throw new Error(`Could not load share links: ${error.message}`);
  return data ? { token: data.token, expiresAt: data.expires_at } : null;
}

export type OpenAlert = {
  id: string;
  kind: "emergency" | "concern";
  message: string | null;
  lat: number | null;
  lng: number | null;
  createdAt: string;
  reference: string;
  passengerName: string;
  phone: string;
  origin: string;
  destination: string;
  departureAt: string;
  plateNumber: string;
};

export async function listOpenAlerts(): Promise<OpenAlert[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_trip_alerts");
  if (error) throw new Error(`Could not load alerts: ${error.message}`);
  return ((data ?? []) as Record<string, unknown>[]).map((a) => ({
    id: String(a.id),
    kind: a.kind === "emergency" ? "emergency" : "concern",
    message: (a.message as string) ?? null,
    lat: a.lat == null ? null : Number(a.lat),
    lng: a.lng == null ? null : Number(a.lng),
    createdAt: String(a.created_at),
    reference: String(a.reference_code),
    passengerName: String(a.passenger_name),
    phone: String(a.phone),
    origin: String(a.origin),
    destination: String(a.destination),
    departureAt: String(a.departure_at),
    plateNumber: String(a.plate_number),
  }));
}

/** When passengers can raise alerts: from 2 hours before departure to 6 hours after the planned arrival. */
export function onTripWindow(departureAt: string, durationMinutes: number, delayMinutes: number, now: Date): boolean {
  const dep = Date.parse(departureAt);
  return now.getTime() >= dep - 2 * 3_600_000 && now.getTime() <= dep + (durationMinutes + 360 + delayMinutes) * 60_000;
}
