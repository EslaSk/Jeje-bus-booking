import Link from "next/link";
import { ReviewCard, Stars } from "@/components/reviews/review-parts";
import { getPublicReviews, getReviewSummary } from "@/lib/reviews/data";

/** Home page: the overall score and the three newest written reviews. Hidden until there is something to show. */
export async function PassengerReviews() {
  const [summary, reviews] = await Promise.all([getReviewSummary(), getPublicReviews(undefined, 1, 3)]);
  if (summary.average === null && reviews.length === 0) return null;
  return (
    <section className="py-8" aria-labelledby="reviews-title" data-testid="home-reviews">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Reviews</p>
          <h2 id="reviews-title" className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            What passengers say
          </h2>
        </div>
        {summary.average !== null && (
          <p className="flex items-center gap-2 text-sm text-mist-300">
            <Stars value={summary.average} />
            <span>
              <strong className="text-mist-100">{summary.average.toFixed(1)}</strong> from {summary.count} rating{summary.count === 1 ? "" : "s"}
            </span>
          </p>
        )}
      </div>
      {reviews.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3">
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </div>
      )}
      <Link href="/reviews" className="mt-4 inline-block text-sm text-accent underline-offset-4 hover:underline">
        Read all reviews →
      </Link>
    </section>
  );
}
