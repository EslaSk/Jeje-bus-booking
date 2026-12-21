/**
 * All dates and times are shown in Africa/Lagos, whatever the device's zone.
 * "Date strings" are calendar days in Lagos, formatted YYYY-MM-DD.
 */
export const LAGOS_TZ = "Africa/Lagos";

const timeFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const longDateFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const isoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: LAGOS_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const hourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: LAGOS_TZ,
  hour: "2-digit",
  hourCycle: "h23",
});

const DATE_STRING = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isDateString(value: string): boolean {
  const match = DATE_STRING.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Midday UTC on that calendar day, which is the same day in Lagos (UTC+1). */
function dateStringToInstant(dateString: string): Date {
  if (!isDateString(dateString)) throw new RangeError(`Not a YYYY-MM-DD date: ${dateString}`);
  return new Date(`${dateString}T12:00:00Z`);
}

/** Today's (or the given instant's) calendar date in Lagos. */
export function lagosDateString(at: Date = new Date()): string {
  return isoDateFormatter.format(at);
}

export function addDays(dateString: string, days: number): string {
  const date = dateStringToInstant(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole days from a to b (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((dateStringToInstant(b).getTime() - dateStringToInstant(a).getTime()) / 86_400_000);
}

/** "06:00" */
export function formatTime(instant: string | Date): string {
  return timeFormatter.format(new Date(instant));
}

/** "Tue, 22 Dec". Accepts an instant or a YYYY-MM-DD date string. */
export function formatShortDate(value: string | Date): string {
  return shortDateFormatter.format(toInstant(value));
}

/** "Tuesday, 22 December 2026". Accepts an instant or a YYYY-MM-DD date string. */
export function formatLongDate(value: string | Date): string {
  return longDateFormatter.format(toInstant(value));
}

function toInstant(value: string | Date): Date {
  if (typeof value === "string" && isDateString(value)) return dateStringToInstant(value);
  return new Date(value);
}

export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

export const PARTS_OF_DAY: { id: PartOfDay; label: string; hours: string }[] = [
  { id: "morning", label: "Morning", hours: "05:00–11:59" },
  { id: "afternoon", label: "Afternoon", hours: "12:00–16:59" },
  { id: "evening", label: "Evening", hours: "17:00–20:59" },
  { id: "night", label: "Night", hours: "21:00–04:59" },
];

/** Which part of the day a departure falls in, by the Lagos clock. */
export function partOfDay(instant: string | Date): PartOfDay {
  const hour = Number(hourFormatter.format(new Date(instant)));
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

/** True once the given instant is now or in the past. */
export function isPast(instant: string | Date, now: Date = new Date()): boolean {
  return new Date(instant).getTime() <= now.getTime();
}

/**
 * Lagos wall-clock date and time -> UTC instant (ISO string).
 * Africa/Lagos is UTC+1 all year (no daylight saving), so the offset is fixed.
 */
export const LAGOS_UTC_OFFSET = "+01:00";

export function lagosLocalToUtc(date: string, time: string): string | null {
  if (!isDateString(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const instant = new Date(`${date}T${time}:00${LAGOS_UTC_OFFSET}`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

/** UTC instant -> the Lagos date ("2026-12-22") and time ("06:00") shown in edit forms. */
export function utcToLagosInputs(instant: string | Date): { date: string; time: string } {
  const at = typeof instant === "string" ? new Date(instant) : instant;
  return { date: lagosDateString(at), time: formatTime(at) };
}
