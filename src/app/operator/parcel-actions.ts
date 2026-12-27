"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { siteOrigin } from "@/lib/auth/passenger";
import { sendParcelEmail } from "@/lib/email/parcel-emails";
import type { ParcelStatus } from "@/lib/express/parcels";
import { requireOperator } from "@/lib/operator/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/trips";

/** Moves a parcel one step on (the database checks the step and the collection code). */

export type AdvanceParcelState = { error?: string; done?: ParcelStatus };

const STEPS: ParcelStatus[] = ["dropped_off", "in_transit", "arrived", "collected"];

export async function advanceParcel(parcelId: string, status: ParcelStatus, _prev: AdvanceParcelState, formData: FormData): Promise<AdvanceParcelState> {
  await requireOperator("/operator/parcels");
  if (!isUuid(parcelId) || !STEPS.includes(status)) return { error: "This parcel can't move to that step." };
  const code = String(formData.get("collectionCode") ?? "").replace(/\D/g, "");
  if (status === "collected" && code.length !== 4) return { error: "Enter the receiver's 4-digit collection code." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("advance_parcel", { p_parcel_id: parcelId, p_status: status, p_collection_code: status === "collected" ? code : null });
  if (error) {
    if (error.message.includes("WRONG_CODE")) return { error: "That collection code doesn't match. Check it with the receiver." };
    if (error.message.includes("BAD_STEP")) return { error: "Someone already moved this parcel on. Refresh the list." };
    console.error("advance_parcel failed:", error.code, error.message);
    return { error: "We couldn't update this parcel. Please try again." };
  }
  if (status === "arrived") {
    const origin = await siteOrigin();
    after(() => sendParcelEmail(parcelId, "arrival", origin).catch((e) => console.error("parcel arrival email failed:", (e as Error).message)));
  }
  refresh();
  return { done: status };
}
