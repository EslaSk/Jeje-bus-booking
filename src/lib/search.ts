import { addDays, daysBetween, isDateString } from "./time";

/** How far ahead passengers can search. */
export const MAX_DAYS_AHEAD = 60;

export type SearchQuery = { from: string; to: string; date: string };

export type ParsedSearch =
  | { ok: true; query: SearchQuery }
  | {
      ok: false;
      reason: "missing" | "same-city" | "bad-date" | "past-date" | "too-far";
      partial: Partial<SearchQuery>;
    };

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  return (v ?? "").trim().slice(0, 80);
}

/**
 * Reads ?from=&to=&date= from the URL. A missing date means today (Lagos).
 * Cities are matched case-insensitively by the database, so they are only trimmed here.
 */
export function parseSearchParams(raw: RawParams, today: string): ParsedSearch {
  const from = first(raw.from);
  const to = first(raw.to);
  const date = first(raw.date) || today;
  const partial = { from: from || undefined, to: to || undefined, date };

  if (!from || !to) return { ok: false, reason: "missing", partial };
  if (from.toLowerCase() === to.toLowerCase()) return { ok: false, reason: "same-city", partial };
  if (!isDateString(date)) return { ok: false, reason: "bad-date", partial: { ...partial, date: today } };
  if (daysBetween(today, date) < 0) return { ok: false, reason: "past-date", partial: { ...partial, date: today } };
  if (daysBetween(today, date) > MAX_DAYS_AHEAD) {
    return { ok: false, reason: "too-far", partial: { ...partial, date: addDays(today, MAX_DAYS_AHEAD) } };
  }
  return { ok: true, query: { from, to, date } };
}

export function searchHref(query: SearchQuery): string {
  const params = new URLSearchParams({ from: query.from, to: query.to, date: query.date });
  return `/search?${params.toString()}`;
}

/** The week shown in the date strip: starts up to 3 days before the chosen date, never before today. */
export function dateStripStart(date: string, today: string): string {
  const start = addDays(date, -3);
  return daysBetween(today, start) < 0 ? today : start;
}
