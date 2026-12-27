/** Public reviews: parsing and display helpers. Pure, so they are unit tested. */

export type PublicReview = {
  id: string;
  name: string;
  stars: number;
  comment: string;
  origin: string;
  destination: string;
  vehicleType: string;
  vehicleSlug: string;
  /** First day of the Lagos month of travel, as "YYYY-MM-DD…". */
  travelledAt: string;
  createdAt: string;
  reply: string | null;
};

export type ReviewSummary = { count: number; average: number | null; written: number; stars: [number, number, number, number, number] };

export type OperatorReview = {
  bookingId: string;
  name: string;
  stars: number;
  comment: string;
  isPublic: boolean;
  hidden: boolean;
  reply: string | null;
  origin: string;
  destination: string;
  departureAt: string;
  tripId: string;
  createdAt: string;
};

export type ReviewFilters = { origin: string | null; destination: string | null; vehicleType: string | null };

type Raw = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0)) || 0;
const clampStars = (v: unknown) => Math.min(5, Math.max(1, Math.round(n(v)) || 1));

export function parsePublicReviews(raw: unknown): PublicReview[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Raw[]).map((r) => ({
    id: s(r.id),
    name: s(r.name) || "A Jeje passenger",
    stars: clampStars(r.stars),
    comment: s(r.comment),
    origin: s(r.origin),
    destination: s(r.destination),
    vehicleType: s(r.vehicle_type),
    vehicleSlug: s(r.vehicle_slug),
    travelledAt: s(r.travelled_at),
    createdAt: s(r.created_at),
    reply: typeof r.reply === "string" && r.reply.trim() ? r.reply : null,
  }));
}

export function parseSummary(raw: unknown): ReviewSummary {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const stars = Array.isArray(r.stars) ? (r.stars as unknown[]).map(n) : [];
  const count = n(r.count);
  return {
    count,
    average: count > 0 && r.average !== null && r.average !== undefined ? Math.round(n(r.average) * 10) / 10 : null,
    written: n(r.written),
    stars: [0, 1, 2, 3, 4].map((i) => stars[i] ?? 0) as ReviewSummary["stars"],
  };
}

export function parseOperatorReviews(raw: unknown): OperatorReview[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Raw[]).map((r) => ({
    bookingId: s(r.booking_id),
    name: s(r.name),
    stars: clampStars(r.stars),
    comment: s(r.comment),
    isPublic: r.is_public === true,
    hidden: r.hidden === true,
    reply: typeof r.reply === "string" ? r.reply : null,
    origin: s(r.origin),
    destination: s(r.destination),
    departureAt: s(r.departure_at),
    tripId: s(r.trip_id),
    createdAt: s(r.created_at),
  }));
}

/** Share of ratings at each star level, 5 stars first, as whole percentages. */
export function starBreakdown(summary: ReviewSummary): { stars: number; count: number; percent: number }[] {
  return [5, 4, 3, 2, 1].map((stars) => {
    const count = summary.stars[stars - 1];
    return { stars, count, percent: summary.count ? Math.round((count / summary.count) * 100) : 0 };
  });
}

/** "January 2027" from the month the database sends ("2027-01-01T00:00:00"). */
export function travelMonth(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(value);
  if (!m) return "";
  return new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15)));
}

export const starsLabel = (stars: number) => `${stars} out of 5 stars`;

export const REVIEW_FILTERS = ["all", "public", "unanswered", "hidden"] as const;
export type OperatorReviewFilter = (typeof REVIEW_FILTERS)[number];

export function parseOperatorFilter(value: unknown): OperatorReviewFilter {
  return (REVIEW_FILTERS as readonly string[]).includes(String(value)) ? (value as OperatorReviewFilter) : "all";
}

/** Read the public page's query: a route as "Lagos|Abuja" and a vehicle type slug, checked against what exists. */
export function parseReviewFilters(
  params: { route?: unknown; type?: unknown },
  known: { routes: { origin: string; destination: string }[]; types: string[] },
): ReviewFilters {
  const route = typeof params.route === "string" ? params.route.split("|") : [];
  const match = route.length === 2 ? known.routes.find((r) => r.origin === route[0] && r.destination === route[1]) : undefined;
  const type = typeof params.type === "string" && known.types.includes(params.type) ? params.type : null;
  return { origin: match?.origin ?? null, destination: match?.destination ?? null, vehicleType: type };
}

export function parsePage(value: unknown): number {
  const p = Number(value);
  return Number.isInteger(p) && p >= 1 && p <= 100 ? p : 1;
}

export function parseReply(value: unknown): { ok: true; reply: string } | { ok: false; error: string } {
  const reply = String(value ?? "").trim();
  if (reply.length > 500) return { ok: false, error: "Keep the reply under 500 characters." };
  return { ok: true, reply };
}

/** How a published review is signed, matching the database: "Ada Okafor" -> "Ada O.". */
export function reviewerName(fullName: string | null | undefined): string {
  const parts = String(fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A Jeje passenger";
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  return parts.length === 1 ? cap(parts[0]) : `${cap(parts[0])} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}
