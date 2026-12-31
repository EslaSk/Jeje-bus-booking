import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewCard, SummaryCard } from "@/components/reviews/review-parts";
import { REVIEWS_PER_PAGE, getPublicReviews, getReviewSummary } from "@/lib/reviews/data";
import { parsePage, parseReviewFilters } from "@/lib/reviews/reviews";
import { getRoutes, getScheduledVehicleTypes } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Passenger reviews",
  description: "What Jeje passengers say about their trips, by route and vehicle, with replies from the Jeje team.",
};

export default function ReviewsPage(props: PageProps<"/reviews">) {
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Passenger reviews</h1>
        <p className="max-w-2xl text-mist-300">
          Written by passengers after they arrived. Every rating counts towards the score; passengers choose whether their words are shown.{" "}
          <Link href="/faq#reviews" className="text-accent underline-offset-4 hover:underline">
            How reviews work
          </Link>
        </p>
      </header>
      <Suspense fallback={<div className="skeleton h-96" />}>
        <ReviewsView searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function ReviewsView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [routes, types] = await Promise.all([getRoutes(), getScheduledVehicleTypes()]);
  const filters = parseReviewFilters(params, { routes, types: types.map((t) => t.slug) });
  const page = parsePage(params.page);
  const [summary, reviews] = await Promise.all([getReviewSummary(filters), getPublicReviews(filters, page)]);
  const routeValue = filters.origin ? `${filters.origin}|${filters.destination}` : "";
  const query = (p: number) => {
    const q = new URLSearchParams();
    if (routeValue) q.set("route", routeValue);
    if (filters.vehicleType) q.set("type", filters.vehicleType);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/reviews?${s}` : "/reviews";
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4 lg:sticky lg:top-24">
        <form method="get" action="/reviews" className="card space-y-3 p-5" data-testid="review-filters">
          <label className="block text-sm">
            <span className="mb-1 block text-xs tracking-wider text-mist-400 uppercase">Route</span>
            <select name="route" defaultValue={routeValue} className="field">
              <option value="">All routes</option>
              {routes.map((r) => (
                <option key={r.id} value={`${r.origin}|${r.destination}`}>
                  {r.origin} → {r.destination}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-xs tracking-wider text-mist-400 uppercase">Vehicle</span>
            <select name="type" defaultValue={filters.vehicleType ?? ""} className="field">
              <option value="">All vehicles</option>
              {types.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1 justify-center text-sm">
              Show reviews
            </button>
            {(routeValue || filters.vehicleType) && (
              <Link href="/reviews" className="btn-ghost text-sm">
                Clear
              </Link>
            )}
          </div>
        </form>
        <SummaryCard summary={summary} title={routeValue ? `${filters.origin} → ${filters.destination}` : "All Jeje trips"} />
      </div>

      <section aria-label="Reviews" className="band-light space-y-3 py-10">
        {reviews.length === 0 ? (
          <p className="card p-6 text-sm text-mist-400">
            {page > 1 ? "No more reviews." : "No written reviews here yet. Travelled with us? Rate your trip from your booking page."}
          </p>
        ) : (
          reviews.map((r) => <ReviewCard key={r.id} review={r} />)
        )}
        {(page > 1 || reviews.length === REVIEWS_PER_PAGE) && (
          <nav aria-label="More reviews" className="flex justify-between pt-2 text-sm">
            {page > 1 ? (
              <Link href={query(page - 1)} className="btn-ghost">
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            {reviews.length === REVIEWS_PER_PAGE && (
              <Link href={query(page + 1)} className="btn-ghost">
                Older →
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
