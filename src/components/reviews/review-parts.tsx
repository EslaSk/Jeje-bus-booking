import { type PublicReview, type ReviewSummary, starBreakdown, starsLabel, travelMonth } from "@/lib/reviews/reviews";

/** Stars for display only. The label carries the number for screen readers. */
export function Stars({ value, className = "text-base" }: { value: number; className?: string }) {
  const rounded = Math.round(value);
  return (
    <span role="img" aria-label={starsLabel(Math.round(value * 10) / 10)} className={`inline-flex tracking-tight ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden="true" className={n <= rounded ? "text-accent" : "text-mist-500/40"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function SummaryCard({ summary, title = "Passenger ratings" }: { summary: ReviewSummary; title?: string }) {
  return (
    <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="summary-title" data-testid="review-summary">
      <h2 id="summary-title" className="text-sm font-semibold text-mist-300">
        {title}
      </h2>
      {summary.average === null ? (
        <p className="text-sm text-mist-400">No ratings yet.</p>
      ) : (
        <>
          <div className="flex items-end gap-3">
            <p className="font-display text-5xl font-semibold tabular-nums">{summary.average.toFixed(1)}</p>
            <div className="pb-1.5">
              <Stars value={summary.average} className="text-xl" />
              <p className="text-xs text-mist-400">
                from {summary.count} rating{summary.count === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <ul className="space-y-1.5" aria-label="Ratings by stars">
            {starBreakdown(summary).map((b) => (
              <li key={b.stars} className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2 text-xs">
                <span className="text-mist-400">{b.stars} star{b.stars === 1 ? "" : "s"}</span>
                <span className="h-2 overflow-hidden rounded-full bg-white/5" aria-hidden="true">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${b.percent}%` }} />
                </span>
                <span className="text-right text-mist-300 tabular-nums">
                  {b.percent}%<span className="sr-only"> ({b.count})</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <article className="card space-y-3 p-5" data-testid="review">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Stars value={review.stars} />
        <p className="text-xs text-mist-500">{travelMonth(review.travelledAt)}</p>
      </header>
      <blockquote className="text-sm leading-relaxed whitespace-pre-line text-mist-100">{review.comment}</blockquote>
      <footer className="text-xs text-mist-400">
        <span className="font-semibold text-mist-200">{review.name}</span> · {review.origin} → {review.destination} · {review.vehicleType}
      </footer>
      {review.reply && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3 text-sm">
          <p className="text-xs font-semibold text-accent">Reply from Jeje</p>
          <p className="mt-1 whitespace-pre-line text-mist-300">{review.reply}</p>
        </div>
      )}
    </article>
  );
}
