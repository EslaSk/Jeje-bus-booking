"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { siteOrigin } from "@/lib/auth/passenger";
import { sendTripUpdateEmails } from "@/lib/email/trip-emails";
import { requireOperator } from "@/lib/operator/auth";
import { createClient } from "@/lib/supabase/server";
import { EMAILED_KINDS, parseTripUpdateForm } from "@/lib/trip-status";
import { isUuid } from "@/lib/trips";

/** Delays and departure news, posted from the trip page. Delays and notices are emailed to paid passengers. */

export type TripUpdateState = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string>; posted?: number };

export async function postTripUpdate(tripId: string, prev: TripUpdateState, formData: FormData): Promise<TripUpdateState> {
  const operator = await requireOperator(`/operator/trips/${tripId}`);
  const values = Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));
  if (!isUuid(tripId)) return { error: "This trip no longer exists." };
  const parsed = parseTripUpdateForm(values);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trip_updates")
    .insert({
      trip_id: tripId,
      kind: parsed.value.kind,
      delay_minutes: parsed.value.delayMinutes,
      message: parsed.value.message,
      created_by: operator.userId,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("trip update failed", error?.code, error?.message);
    return { error: "We couldn't post this update. Please try again.", values };
  }
  if (EMAILED_KINDS.includes(parsed.value.kind)) {
    const origin = await siteOrigin();
    after(() => sendTripUpdateEmails(data.id, origin).catch((e) => console.error("trip update emails failed:", (e as Error).message)));
  }
  refresh();
  return { posted: (prev.posted ?? 0) + 1 };
}

export async function deleteTripUpdate(tripId: string, updateId: string): Promise<void> {
  await requireOperator(`/operator/trips/${tripId}`);
  if (!isUuid(updateId)) return;
  const supabase = await createClient();
  await supabase.from("trip_updates").delete().eq("id", updateId);
  refresh();
}
