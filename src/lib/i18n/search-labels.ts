import { translate, type Locale } from "./locales";

const KEYS = [
  "search.aria",
  "search.from",
  "search.leavingFrom",
  "search.to",
  "search.goingTo",
  "search.chooseFromFirst",
  "search.swap",
  "search.date",
  "search.vehicle",
  "search.anyVehicle",
  "search.find",
  "search.update",
] as const;

export type SearchLabels = Record<(typeof KEYS)[number], string>;

/** The search form's text in one language, ready to hand to the (client) form. */
export function searchLabels(locale: Locale): SearchLabels {
  return Object.fromEntries(KEYS.map((k) => [k, translate(locale, k)])) as SearchLabels;
}
