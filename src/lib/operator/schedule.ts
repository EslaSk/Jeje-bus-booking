/**
 * Driver and vehicle schedule checks. Pure, so the rules are easy to test and
 * the owner can change the limits (operator_settings) without code changes.
 *
 * Default limits follow FRSC guidance for commercial drivers:
 *  - a 30-minute break every 3 hours of driving (so no stretch reaches the
 *    5-hour continuous-driving limit),
 *  - at most 12.5 hours of driving in any 24 hours,
 *  - at least 8 hours' rest in any 24 hours.
 * A vehicle also needs turnaround time (cleaning, fuel) between trips.
 */
export type ScheduleLimits = {
  maxContinuousDrivingMinutes: number;
  breakEveryMinutes: number;
  breakMinutes: number;
  minRestMinutes: number;
  maxDailyDrivingMinutes: number;
  vehicleTurnaroundMinutes: number;
};

export const DEFAULT_LIMITS: ScheduleLimits = {
  maxContinuousDrivingMinutes: 300,
  breakEveryMinutes: 180,
  breakMinutes: 30,
  minRestMinutes: 480,
  maxDailyDrivingMinutes: 750,
  vehicleTurnaroundMinutes: 60,
};

export type ScheduledTrip = {
  tripId: string;
  departureAt: string;
  /** Driving time for the route, without breaks. */
  drivingMinutes: number;
  label?: string;
};

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Breaks needed on one trip: one after every full stretch, none at the very end. */
export function breaksNeeded(drivingMinutes: number, limits: ScheduleLimits): number {
  return Math.max(0, Math.ceil(drivingMinutes / limits.breakEveryMinutes) - 1);
}

/** Departure to arrival, breaks included. */
export function blockMinutes(drivingMinutes: number, limits: ScheduleLimits): number {
  return drivingMinutes + breaksNeeded(drivingMinutes, limits) * limits.breakMinutes;
}

export function arrivalAt(trip: Pick<ScheduledTrip, "departureAt" | "drivingMinutes">, limits: ScheduleLimits): string {
  return new Date(Date.parse(trip.departureAt) + blockMinutes(trip.drivingMinutes, limits) * MIN).toISOString();
}

type Span = { trip: ScheduledTrip; start: number; end: number; driving: number };

const spans = (trips: readonly ScheduledTrip[], limits: ScheduleLimits): Span[] =>
  trips
    .map((trip) => {
      const start = Date.parse(trip.departureAt);
      return { trip, start, end: start + blockMinutes(trip.drivingMinutes, limits) * MIN, driving: trip.drivingMinutes };
    })
    .sort((a, b) => a.start - b.start);

const name = (s: Span) => s.trip.label ?? s.trip.tripId;
const hours = (minutes: number) => `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;

/** Minutes of `span` that fall inside [from, to). Driving is spread evenly across the block. */
function drivingWithin(s: Span, from: number, to: number): number {
  const overlap = Math.max(0, Math.min(s.end, to) - Math.max(s.start, from));
  return overlap === 0 ? 0 : (s.driving * overlap) / (s.end - s.start);
}

/** Problems with one driver's trips. Empty means the schedule is fine. */
export function checkDriverSchedule(trips: readonly ScheduledTrip[], limits: ScheduleLimits): string[] {
  const problems = new Set<string>();
  const list = spans(trips, limits);

  for (let i = 1; i < list.length; i++) {
    if (list[i].start < list[i - 1].end) problems.add(`${name(list[i])} starts before ${name(list[i - 1])} has arrived.`);
  }

  for (const s of list) {
    if (limits.breakEveryMinutes > limits.maxContinuousDrivingMinutes) {
      problems.add(`Breaks every ${hours(limits.breakEveryMinutes)} would mean more than ${hours(limits.maxContinuousDrivingMinutes)} of continuous driving.`);
    }
    // Every 24 hours starting at a departure: driving and rest limits.
    const from = s.start;
    const to = from + DAY;
    const inWindow = list.filter((o) => o.end > from && o.start < to);
    const driving = Math.round(inWindow.reduce((sum, o) => sum + drivingWithin(o, from, to), 0));
    if (driving > limits.maxDailyDrivingMinutes) {
      problems.add(`${hours(driving)} of driving in the 24 hours from ${name(s)}; the limit is ${hours(limits.maxDailyDrivingMinutes)}.`);
    }
    // Longest break between duties inside the window (including before the first and after the last).
    let longestRest = 0;
    let cursor = from;
    for (const o of inWindow) {
      longestRest = Math.max(longestRest, (Math.max(o.start, from) - cursor) / MIN);
      cursor = Math.max(cursor, Math.min(o.end, to));
    }
    longestRest = Math.max(longestRest, (to - cursor) / MIN);
    if (longestRest < limits.minRestMinutes) {
      problems.add(`No ${hours(limits.minRestMinutes)} rest in the 24 hours from ${name(s)}.`);
    }
  }
  return [...problems];
}

/** Problems with one vehicle's trips: overlapping, or not enough turnaround. */
export function checkVehicleSchedule(trips: readonly ScheduledTrip[], limits: ScheduleLimits): string[] {
  const problems: string[] = [];
  const list = spans(trips, limits);
  for (let i = 1; i < list.length; i++) {
    const gap = (list[i].start - list[i - 1].end) / MIN;
    if (gap < 0) problems.push(`${name(list[i])} leaves before ${name(list[i - 1])} has arrived.`);
    else if (gap < limits.vehicleTurnaroundMinutes) {
      problems.push(`Only ${Math.round(gap)} minutes between ${name(list[i - 1])} arriving and ${name(list[i])}; allow ${limits.vehicleTurnaroundMinutes}.`);
    }
  }
  return problems;
}
