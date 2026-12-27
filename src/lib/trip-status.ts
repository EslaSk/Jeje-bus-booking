/**
 * Trip updates (delays, boarding, departed...) and ratings: pure rules, so
 * the ticket, the account page, emails, and the operator console agree.
 */

export const TRIP_UPDATE_KINDS = ["on_time", "delayed", "boarding", "departed", "arrived", "notice"] as const;
export type TripUpdateKind = (typeof TRIP_UPDATE_KINDS)[number];

export const TRIP_UPDATE_LABELS: Record<TripUpdateKind, string> = {
  on_time: "On time",
  delayed: "Delayed",
  boarding: "Boarding now",
  departed: "Departed",
  arrived: "Arrived",
  notice: "Notice",
};

export type TripUpdate = { kind: TripUpdateKind; delayMinutes: number | null; message: string | null; createdAt: string };

export type TripStatus = {
  label: string;
  tone: "ok" | "warn" | "info" | "done";
  /** Departure including any delay. */
  expectedDepartureAt: string;
  /** Arrival estimate: expected departure plus planned driving time and breaks. */
  expectedArrivalAt: string | null;
  /** The latest update's message, if any. */
  message: string | null;
  updatedAt: string | null;
};

const MIN = 60_000;
/** Matches the schedule rules: a 30-minute break every 3 hours of driving. */
export function plannedJourneyMinutes(drivingMinutes: number): number {
  return drivingMinutes + Math.max(0, Math.ceil(drivingMinutes / 180) - 1) * 30;
}

/**
 * The current status from the newest updates. A later "on time" clears an
 * earlier delay; "notice" adds a message without changing the timing.
 */
export function tripStatus(departureAt: string, drivingMinutes: number | null, updates: readonly TripUpdate[]): TripStatus {
  const sorted = [...updates].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const latest = sorted[0] ?? null;
  const timing = sorted.find((u) => u.kind !== "notice") ?? null;
  const delay = timing?.kind === "delayed" ? (timing.delayMinutes ?? 0) : 0;
  const expectedDepartureAt = new Date(Date.parse(departureAt) + delay * MIN).toISOString();
  const expectedArrivalAt =
    drivingMinutes === null ? null : new Date(Date.parse(expectedDepartureAt) + plannedJourneyMinutes(drivingMinutes) * MIN).toISOString();

  const kind = timing?.kind ?? "on_time";
  const label = kind === "delayed" ? `Delayed ${formatMinutes(delay)}` : TRIP_UPDATE_LABELS[kind];
  const tone: TripStatus["tone"] = kind === "delayed" ? "warn" : kind === "arrived" || kind === "departed" ? "done" : kind === "boarding" ? "info" : "ok";
  return { label, tone, expectedDepartureAt, expectedArrivalAt, message: latest?.message ?? null, updatedAt: latest?.createdAt ?? null };
}

/** 45 -> "45 min", 90 -> "1 h 30 min", 120 -> "2 h". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export type TripUpdateField = "kind" | "delayMinutes" | "message";
export type TripUpdateInput = { kind: TripUpdateKind; delayMinutes: number | null; message: string | null };

export function parseTripUpdateForm(input: Record<string, unknown>):
  | { ok: true; value: TripUpdateInput }
  | { ok: false; errors: Partial<Record<TripUpdateField, string>> } {
  const errors: Partial<Record<TripUpdateField, string>> = {};
  const kind = String(input.kind ?? "").trim();
  const message = String(input.message ?? "").trim().replace(/\s+/g, " ");
  const delayRaw = String(input.delayMinutes ?? "").trim();
  const delay = /^\d+$/.test(delayRaw) ? Number(delayRaw) : null;

  if (!(TRIP_UPDATE_KINDS as readonly string[]).includes(kind)) errors.kind = "Choose an update.";
  if (kind === "delayed" && (delay === null || delay < 5 || delay > 720)) errors.delayMinutes = "Delay must be 5 to 720 minutes.";
  if (message.length > 280) errors.message = "Keep the message under 280 characters.";
  if (kind === "notice" && !message) errors.message = "A notice needs a message.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { kind: kind as TripUpdateKind, delayMinutes: kind === "delayed" ? delay : null, message: message || null } };
}

/** Updates that passengers are emailed about. */
export const EMAILED_KINDS: readonly TripUpdateKind[] = ["delayed", "notice"];

// --- Ratings ---------------------------------------------------------------------

/** A trip can be rated once its planned arrival time has passed. */
export function canRate(departureAt: string, drivingMinutes: number | null, now: Date): boolean {
  const journey = plannedJourneyMinutes(drivingMinutes ?? 0);
  // The database uses driving time only; breaks make our estimate later, never earlier.
  return now.getTime() >= Date.parse(departureAt) + journey * MIN;
}

export function parseRatingForm(input: Record<string, unknown>): { ok: true; stars: number; comment: string | null } | { ok: false; error: string } {
  const stars = Number(String(input.stars ?? ""));
  const comment = String(input.comment ?? "").trim();
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, error: "Choose 1 to 5 stars." };
  if (comment.length > 500) return { ok: false, error: "Keep your comment under 500 characters." };
  return { ok: true, stars, comment: comment || null };
}

/** Average to one decimal, or null with no ratings. */
export function averageStars(stars: readonly number[]): number | null {
  if (!stars.length) return null;
  return Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10;
}
