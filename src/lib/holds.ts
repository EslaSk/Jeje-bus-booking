/**
 * Seat hold timing and the error kinds the create_hold database function raises.
 * The 10-minute length itself is enforced in the database; this mirrors it for display.
 */
export const HOLD_MINUTES = 10;
export const HOLD_MS = HOLD_MINUTES * 60_000;

/** Show the countdown in a warning colour once this little time is left. */
export const HOLD_WARNING_MS = 2 * 60_000;

export type HoldClock = {
  expired: boolean;
  msLeft: number;
  /** "09:41", never negative */
  label: string;
  warning: boolean;
};

export function holdClock(expiresAt: string | Date, now: number | Date = Date.now(), maxMs: number = HOLD_MS): HoldClock {
  const end = typeof expiresAt === "string" ? Date.parse(expiresAt) : expiresAt.getTime();
  if (Number.isNaN(end)) throw new RangeError("expiresAt is not a valid time");
  const current = typeof now === "number" ? now : now.getTime();
  // Capped at the hold length: a device clock running slightly behind the database must not show 10:01.
  const msLeft = Math.min(maxMs, Math.max(0, end - current));
  const totalSeconds = Math.ceil(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return {
    expired: msLeft === 0,
    msLeft,
    label: `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
    warning: msLeft > 0 && msLeft <= HOLD_WARNING_MS,
  };
}

/** Spoken form for screen readers: "9 minutes 41 seconds left". */
export function holdClockSpoken(clock: HoldClock): string {
  if (clock.expired) return "Your seat hold has expired";
  const totalSeconds = Math.ceil(clock.msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  if (seconds || !minutes) parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  return `${parts.join(" ")} left`;
}

export type HoldError =
  | { kind: "seat_taken"; seats: string[] }
  | { kind: "code_collision" }
  | { kind: "trip_departed" }
  | { kind: "trip_not_found" }
  | { kind: "invalid"; detail: string }
  | { kind: "hold_not_active" }
  | { kind: "sign_in_required" }
  | { kind: "profile_incomplete" }
  | { kind: "unknown"; detail: string };

/** Turns a database error message such as "SEAT_TAKEN:4B,4C" into a typed error. */
export function parseHoldError(message: string): HoldError {
  const [code, rest = ""] = message.trim().split(":", 2);
  switch (code) {
    case "SEAT_TAKEN":
      return { kind: "seat_taken", seats: rest.split(",").map((s) => s.trim()).filter(Boolean) };
    case "CODE_COLLISION":
      return { kind: "code_collision" };
    case "TRIP_DEPARTED":
      return { kind: "trip_departed" };
    case "TRIP_NOT_FOUND":
      return { kind: "trip_not_found" };
    case "HOLD_NOT_ACTIVE":
      return { kind: "hold_not_active" };
    case "SIGN_IN_REQUIRED":
      return { kind: "sign_in_required" };
    case "PROFILE_INCOMPLETE":
      return { kind: "profile_incomplete" };
    case "NO_SEATS":
    case "TOO_MANY_SEATS":
    case "BAD_SEAT":
    case "BAD_CODES":
    case "BAD_DETAILS":
      return { kind: "invalid", detail: message };
    default:
      return { kind: "unknown", detail: message };
  }
}

/** "Seat 4B was just taken." / "Seats 4B and 4C were just taken." */
export function seatTakenMessage(seats: string[]): string {
  if (seats.length === 0) return "One of your seats was just taken.";
  if (seats.length === 1) return `Seat ${seats[0]} was just taken.`;
  const list = `${seats.slice(0, -1).join(", ")} and ${seats[seats.length - 1]}`;
  return `Seats ${list} were just taken.`;
}
