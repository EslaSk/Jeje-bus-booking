"use server";

import { refresh } from "next/cache";
import { requireOperator } from "@/lib/operator/auth";
import { parseReply } from "@/lib/reviews/reviews";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/trips";

/** Moderating public reviews. The database checks the caller is an operator too. */

export type ReplyState = { error?: string; saved?: boolean };

export async function setReviewHidden(bookingId: string, hidden: boolean): Promise<{ error?: string }> {
  await requireOperator("/operator/reviews");
  if (!isUuid(bookingId)) return { error: "Review not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_review_hidden", { p_booking_id: bookingId, p_hidden: hidden });
  if (error) {
    console.error("set_review_hidden failed:", error.message);
    return { error: "We couldn't change this review. Please try again." };
  }
  refresh();
  return {};
}

export async function replyToReview(bookingId: string, _prev: ReplyState, formData: FormData): Promise<ReplyState> {
  await requireOperator("/operator/reviews");
  if (!isUuid(bookingId)) return { error: "Review not found." };
  const parsed = parseReply(formData.get("reply"));
  if (!parsed.ok) return { error: parsed.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reply_to_review", { p_booking_id: bookingId, p_reply: parsed.reply });
  if (error) {
    console.error("reply_to_review failed:", error.message);
    return { error: "We couldn't save the reply. Please try again." };
  }
  refresh();
  return { saved: true };
}
