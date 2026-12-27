import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import {
  type OperatorReview,
  type OperatorReviewFilter,
  parseOperatorReviews,
  parsePublicReviews,
  parseSummary,
  type PublicReview,
  type ReviewFilters,
  type ReviewSummary,
} from "./reviews";

export const REVIEWS_PER_PAGE = 20;

const NO_FILTERS: ReviewFilters = { origin: null, destination: null, vehicleType: null };

export async function getPublicReviews(filters: ReviewFilters = NO_FILTERS, page = 1, perPage = REVIEWS_PER_PAGE): Promise<PublicReview[]> {
  const { data, error } = await createPublicClient().rpc("public_reviews", {
    p_origin: filters.origin,
    p_destination: filters.destination,
    p_vehicle_type: filters.vehicleType,
    p_limit: perPage,
    p_offset: (page - 1) * perPage,
  });
  if (error) {
    console.error("public_reviews failed:", error.message);
    return [];
  }
  return parsePublicReviews(data);
}

export async function getReviewSummary(filters: ReviewFilters = NO_FILTERS): Promise<ReviewSummary> {
  const { data, error } = await createPublicClient().rpc("review_summary", {
    p_origin: filters.origin,
    p_destination: filters.destination,
    p_vehicle_type: filters.vehicleType,
  });
  if (error) console.error("review_summary failed:", error.message);
  return parseSummary(error ? null : data);
}

export async function getOperatorReviews(filter: OperatorReviewFilter): Promise<OperatorReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_reviews", { p_filter: filter, p_limit: 100 });
  if (error) throw new Error(`Could not load reviews: ${error.message}`);
  return parseOperatorReviews(data);
}

/** Whether the signed-in passenger published their rating of this booking. */
export async function getMyReviewVisibility(bookingId: string): Promise<{ isPublic: boolean; hidden: boolean; reply: string | null } | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("trip_ratings").select("is_public, hidden_at, reply").eq("booking_id", bookingId).maybeSingle();
  if (!data) return null;
  const d = data as { is_public: boolean; hidden_at: string | null; reply: string | null };
  return { isPublic: d.is_public, hidden: d.hidden_at !== null, reply: d.reply };
}
