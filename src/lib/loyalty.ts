/**
 * Jeje loyalty: levels, points, and the yearly reset. Pure, so it is easy to
 * test and the server can recompute it before every payment.
 *
 * Rules:
 *  - 1 point for every ₦100 paid. Only trips that have departed count, and a
 *    cancelled booking never counts. One booking is one trip.
 *  - Silver (10%) after 5 trips in total. It is never lost.
 *  - Gold (15%) at 1,500 points and Platinum (20%, the ceiling) at 3,000
 *    points, earned within one loyalty year.
 *  - A loyalty year is 365 days, counted from the sign-up date. Points start
 *    again from 0 each year, so Gold and Platinum drop back to Silver (10%)
 *    and climb again.
 */

export const NAIRA_PER_POINT = 100;
export const LOYALTY_YEAR_DAYS = 365;
export const MAX_DISCOUNT_PERCENT = 20;

export type LoyaltyLevel = "starter" | "silver" | "gold" | "platinum";

export type LevelRule = {
  level: LoyaltyLevel;
  name: string;
  percent: number;
  /** Trips needed in total (all years). */
  minTrips: number;
  /** Points needed in the current loyalty year. */
  minPoints: number;
};

export const LOYALTY_LEVELS: readonly LevelRule[] = [
  { level: "starter", name: "Starter", percent: 0, minTrips: 0, minPoints: 0 },
  { level: "silver", name: "Silver", percent: 10, minTrips: 5, minPoints: 0 },
  { level: "gold", name: "Gold", percent: 15, minTrips: 5, minPoints: 1500 },
  { level: "platinum", name: "Platinum", percent: 20, minTrips: 5, minPoints: 3000 },
];

export type LoyaltyTrip = { departedAt: string; paidNgn: number };

export type LoyaltySummary = {
  level: LoyaltyLevel;
  name: string;
  percent: number;
  /** Points earned in the current loyalty year. */
  points: number;
  /** Trips taken in total. */
  trips: number;
  /** Trips taken in the current loyalty year. */
  tripsThisYear: number;
  yearStartsAt: string;
  /** When points go back to 0 (Gold and Platinum drop to Silver). */
  yearEndsAt: string;
  next: null | {
    level: LoyaltyLevel;
    name: string;
    percent: number;
    tripsNeeded: number;
    pointsNeeded: number;
    /** 0 to 100, for a progress bar. */
    progressPercent: number;
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function pointsFor(paidNgn: number): number {
  if (!Number.isSafeInteger(paidNgn) || paidNgn < 0) {
    throw new RangeError(`Amount paid must be a whole number of naira, got ${paidNgn}`);
  }
  return Math.floor(paidNgn / NAIRA_PER_POINT);
}

/** The loyalty year that contains `now`: [start, end). */
export function loyaltyYear(signupAt: string, now: Date): { start: Date; end: Date } {
  const signup = new Date(signupAt).getTime();
  if (Number.isNaN(signup)) throw new RangeError(`Bad sign-up date: ${signupAt}`);
  const yearMs = LOYALTY_YEAR_DAYS * DAY_MS;
  const index = Math.max(0, Math.floor((now.getTime() - signup) / yearMs));
  const start = signup + index * yearMs;
  return { start: new Date(start), end: new Date(start + yearMs) };
}

export function levelFor(trips: number, points: number): LevelRule {
  let best = LOYALTY_LEVELS[0];
  for (const rule of LOYALTY_LEVELS) {
    if (trips >= rule.minTrips && points >= rule.minPoints) best = rule;
  }
  return best;
}

export function computeLoyalty({
  signupAt,
  trips,
  now,
}: {
  signupAt: string;
  trips: readonly LoyaltyTrip[];
  now: Date;
}): LoyaltySummary {
  const { start, end } = loyaltyYear(signupAt, now);
  let total = 0;
  let thisYear = 0;
  let points = 0;
  for (const trip of trips) {
    const departed = new Date(trip.departedAt).getTime();
    if (Number.isNaN(departed) || departed > now.getTime()) continue;
    total += 1;
    if (departed >= start.getTime()) {
      thisYear += 1;
      points += pointsFor(trip.paidNgn);
    }
  }

  const rule = levelFor(total, points);
  const nextRule = LOYALTY_LEVELS[LOYALTY_LEVELS.indexOf(rule) + 1];
  let next: LoyaltySummary["next"] = null;
  if (nextRule) {
    const tripsNeeded = Math.max(0, nextRule.minTrips - total);
    const pointsNeeded = Math.max(0, nextRule.minPoints - points);
    // Starter climbs by trips; the higher levels climb by points.
    const progress =
      nextRule.minPoints > 0
        ? (points - rule.minPoints) / (nextRule.minPoints - rule.minPoints)
        : total / nextRule.minTrips;
    next = {
      level: nextRule.level,
      name: nextRule.name,
      percent: nextRule.percent,
      tripsNeeded,
      pointsNeeded,
      progressPercent: Math.max(0, Math.min(100, Math.floor(progress * 100))),
    };
  }

  return {
    level: rule.level,
    name: rule.name,
    percent: rule.percent,
    points,
    trips: total,
    tripsThisYear: thisYear,
    yearStartsAt: start.toISOString(),
    yearEndsAt: end.toISOString(),
    next,
  };
}
