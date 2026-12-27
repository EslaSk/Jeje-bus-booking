/**
 * Week and month views for the operator dashboard. Pure, so ranges, totals,
 * and the chart scale are unit-tested.
 */
import { addDays } from "../time";

export type DashboardPeriod = "week" | "month";

export function parsePeriod(raw: unknown): DashboardPeriod {
  return raw === "month" ? "month" : "week";
}

/** The last 7 or 30 Lagos days, ending today. */
export function periodRange(period: DashboardPeriod, today: string): { from: string; to: string } {
  return { from: addDays(today, period === "week" ? -6 : -29), to: today };
}

export type DailyStat = {
  day: string;
  bookingsPaid: number;
  seatsSold: number;
  cancellations: number;
  /** Null for staff. */
  revenueNgn: number | null;
  ratings: number;
  averageStars: number | null;
};

export type PeriodTotals = {
  bookingsPaid: number;
  seatsSold: number;
  cancellations: number;
  revenueNgn: number | null;
  ratings: number;
  /** Weighted by the number of ratings each day. */
  averageStars: number | null;
  busiestDay: string | null;
};

export function periodTotals(days: readonly DailyStat[]): PeriodTotals {
  const sum = (f: (d: DailyStat) => number) => days.reduce((n, d) => n + f(d), 0);
  const ratings = sum((d) => d.ratings);
  const starTotal = sum((d) => (d.averageStars ?? 0) * d.ratings);
  const busiest = days.reduce<DailyStat | null>((best, d) => (d.seatsSold > (best?.seatsSold ?? 0) ? d : best), null);
  return {
    bookingsPaid: sum((d) => d.bookingsPaid),
    seatsSold: sum((d) => d.seatsSold),
    cancellations: sum((d) => d.cancellations),
    revenueNgn: days.some((d) => d.revenueNgn === null) ? null : sum((d) => d.revenueNgn ?? 0),
    ratings,
    averageStars: ratings ? Math.round((starTotal / ratings) * 10) / 10 : null,
    busiestDay: busiest?.day ?? null,
  };
}

/** A round axis maximum and evenly spaced ticks from 0. `whole`: counts, so no fractional ticks. */
export function niceScale(max: number, { whole = false }: { whole?: boolean } = {}): { max: number; ticks: number[] } {
  if (max <= 0) return { max: 1, ticks: [0, 1] };
  const rough = max / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const steps = whole ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  const step = Math.max(whole ? 1 : 0, steps.map((m) => m * pow).find((s) => s >= rough)!);
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(Math.round(t * 100) / 100);
  return { max: top, ticks };
}
