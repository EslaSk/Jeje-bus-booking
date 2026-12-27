import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/operator/ui";
import { Stars } from "@/components/reviews/review-parts";
import { HideButton, ReplyForm } from "@/components/reviews/review-moderation";
import { requireOperator } from "@/lib/operator/auth";
import { getOperatorReviews } from "@/lib/reviews/data";
import { type OperatorReviewFilter, parseOperatorFilter, REVIEW_FILTERS } from "@/lib/reviews/reviews";
import { formatShortDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Reviews" };

const LABELS: Record<OperatorReviewFilter, string> = { all: "All", public: "Public", unanswered: "Low, no reply", hidden: "Hidden" };

export default function ReviewsPage(props: PageProps<"/operator/reviews">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Ratings with comments. Passengers choose whether theirs is public. Hide anything abusive or that shares personal details, and reply publicly where it helps."
      />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <Reviews searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Reviews({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/reviews");
  const filter = parseOperatorFilter((await searchParams).filter);
  const reviews = await getOperatorReviews(filter);
  return (
    <>
      <nav aria-label="Filter reviews" className="flex flex-wrap gap-2">
        {REVIEW_FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/operator/reviews" : `/operator/reviews?filter=${f}`}
            aria-current={f === filter ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${f === filter ? "border-accent/60 text-accent" : "border-white/10 text-mist-300 hover:text-accent"}`}
          >
            {LABELS[f]}
          </Link>
        ))}
      </nav>
      {reviews.length === 0 ? (
        <EmptyState title="Nothing here">No reviews match this filter.</EmptyState>
      ) : (
        <ul className="space-y-3" data-testid="operator-reviews">
          {reviews.map((r) => (
            <li key={r.bookingId} className={`card space-y-3 p-4 ${r.hidden ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-sm">
                    <Stars value={r.stars} />
                    <span className="font-semibold">{r.name}</span>
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-mist-400">
                      {r.hidden ? "Hidden" : r.isPublic ? "Public" : "Private"}
                    </span>
                  </p>
                  <p className="text-xs text-mist-400">
                    <Link href={`/operator/trips/${r.tripId}`} className="underline-offset-4 hover:underline">
                      {r.origin} → {r.destination}, {formatShortDate(r.departureAt)} {formatTime(r.departureAt)}
                    </Link>{" "}
                    · rated {formatShortDate(r.createdAt)}
                  </p>
                </div>
                {(r.isPublic || r.hidden) && <HideButton bookingId={r.bookingId} hidden={r.hidden} />}
              </div>
              <blockquote className="text-sm whitespace-pre-line">{r.comment}</blockquote>
              <ReplyForm bookingId={r.bookingId} reply={r.reply} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
