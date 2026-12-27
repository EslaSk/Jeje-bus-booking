/**
 * Where a trip is, worked out from the timetable, any posted delay, the
 * terminal's departed/arrived news, and the crew's last reported position.
 * Pure: the database supplies the facts, this turns them into progress.
 */

export type LiveTrip = {
  tripId: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  departureAt: string;
  durationMinutes: number;
  delayMinutes: number;
  departedAt: string | null;
  arrivedAt: string | null;
  vehicleName: string;
  plateNumber: string;
  driverFirstName: string | null;
  position: { lat: number; lng: number; accuracyM: number | null; recordedAt: string } | null;
  /** Shared view only. */
  passengerFirstName?: string;
  expiresAt?: string;
};

export function parseLiveTrip(json: unknown): LiveTrip | null {
  if (!json || typeof json !== "object") return null;
  const d = json as Record<string, unknown>;
  const pos = d.position as Record<string, unknown> | null | undefined;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  return {
    tripId: String(d.trip_id),
    origin: String(d.origin),
    originTerminal: String(d.origin_terminal),
    destination: String(d.destination),
    destinationTerminal: String(d.destination_terminal),
    departureAt: String(d.departure_at),
    durationMinutes: Number(d.duration_minutes),
    delayMinutes: Number(d.delay_minutes ?? 0),
    departedAt: str(d.departed_at),
    arrivedAt: str(d.arrived_at),
    vehicleName: String(d.vehicle_name),
    plateNumber: String(d.plate_number),
    driverFirstName: str(d.driver_first_name) || null,
    position: pos
      ? { lat: Number(pos.lat), lng: Number(pos.lng), accuracyM: pos.accuracy_m == null ? null : Number(pos.accuracy_m), recordedAt: String(pos.recorded_at) }
      : null,
    passengerFirstName: str(d.passenger_first_name) ?? undefined,
    expiresAt: str(d.expires_at) ?? undefined,
  };
}

export type TripProgress =
  | { phase: "before"; leavesAt: string }
  | { phase: "on_road"; percent: number; arrivesAt: string }
  | { phase: "arrived"; arrivedAt: string };

/**
 * Before departure, on the road (with a percentage and an arrival estimate),
 * or arrived. The terminal's news wins over the clock: a bus marked departed
 * is on the road even if it left early, and one marked arrived has arrived.
 * Without news, the clock decides, shifted by any posted delay.
 */
export function tripProgress(t: Pick<LiveTrip, "departureAt" | "durationMinutes" | "delayMinutes" | "departedAt" | "arrivedAt">, now: Date): TripProgress {
  const delayMs = Math.max(0, t.delayMinutes) * 60_000;
  const plannedStart = Date.parse(t.departureAt) + delayMs;
  const start = t.departedAt ? Date.parse(t.departedAt) : plannedStart;
  const end = start + t.durationMinutes * 60_000;
  if (t.arrivedAt) return { phase: "arrived", arrivedAt: t.arrivedAt };
  const at = now.getTime();
  if (!t.departedAt && at < plannedStart) return { phase: "before", leavesAt: new Date(plannedStart).toISOString() };
  if (at >= end && !t.departedAt) return { phase: "arrived", arrivedAt: new Date(end).toISOString() };
  // On the road: never show 100% until the terminal says it has arrived.
  const percent = Math.min(99, Math.max(0, Math.floor(((at - start) / (end - start)) * 100)));
  return { phase: "on_road", percent, arrivesAt: new Date(Math.max(end, at)).toISOString() };
}

/** A map link for the last position (opens the phone's maps app). */
export function mapLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/** "12 min ago" for a position report. */
export function minutesAgo(iso: string, now: Date): string {
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  return mins < 1 ? "just now" : `${mins} min ago`;
}

/** The WhatsApp share link for a trip-share URL. */
export function whatsappShare(url: string, firstName: string, destination: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Follow my Jeje trip to ${destination} live (${firstName}): ${url}`)}`;
}
