"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getPassengerSession } from "@/lib/auth/passenger";
import { SIGN_IN, withNext } from "@/lib/auth/paths";
import { normalizeReferenceCode } from "@/lib/codes";
import { createClient } from "@/lib/supabase/server";
import { parseRatingForm } from "@/lib/trip-status";
import { isUuid } from "@/lib/trips";

/** Ratings and the waitlist. The database functions check the passenger and the rules. */

export type RatingState = { error?: string; saved?: boolean };

export async function rateTrip(reference: string, _prev: RatingState, formData: FormData): Promise<RatingState> {
  const code = normalizeReferenceCode(reference);
  if (!code) return { error: "This booking can't be rated." };
  const session = await getPassengerSession();
  if (session.status !== "passenger") return { error: "Sign in to the account that made this booking to rate it." };
  const parsed = parseRatingForm(Object.fromEntries(formData.entries()));
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("rate_trip", { p_reference: code, p_stars: parsed.stars, p_comment: parsed.comment ?? undefined, p_public: formData.get("public") === "on" });
  if (error) {
    if (error.message.includes("TOO_EARLY")) return { error: "You can rate this trip once it has arrived." };
    if (error.message.includes("NOT_FOUND")) return { error: "Only the account that made this booking can rate it." };
    return { error: "We couldn't save your rating. Please try again." };
  }
  refresh();
  return { saved: true };
}

export type WaitlistState = { error?: string; joined?: boolean };

export async function joinWaitlist(tripId: string, _prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  const here = `/trips/${tripId}/waitlist`;
  const session = await getPassengerSession();
  if (session.status === "signed-out") redirect(withNext(SIGN_IN, here));
  if (!isUuid(tripId)) return { error: "This trip no longer exists." };
  const seats = Number(formData.get("seats"));
  if (!Number.isInteger(seats) || seats < 1 || seats > 6) return { error: "Choose 1 to 6 seats." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("join_waitlist", { p_trip_id: tripId, p_seats: seats });
  if (error) {
    if (error.message.includes("SEATS_AVAILABLE")) return { error: "Good news: there are enough seats free right now. Book them on the trip page." };
    if (error.message.includes("PROFILE_INCOMPLETE")) return { error: "Finish your profile first, then join the waitlist." };
    if (error.message.includes("TRIP_NOT_FOUND")) return { error: "This trip has left or no longer exists." };
    return { error: "We couldn't add you to the waitlist. Please try again." };
  }
  refresh();
  return { joined: true };
}

export async function leaveWaitlist(tripId: string): Promise<void> {
  if (!isUuid(tripId)) return;
  const supabase = await createClient();
  await supabase.from("trip_waitlist").delete().eq("trip_id", tripId);
  refresh();
}
