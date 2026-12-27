"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { siteOrigin } from "@/lib/auth/passenger";
import { sendCharterEmail } from "@/lib/email/charter-emails";
import { requireOperator } from "@/lib/operator/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/trips";

/** Crew and status changes for charters. The database checks clashes and steps. */

export type CharterActionState = { error?: string; done?: string };

const MESSAGES: Record<string, string> = {
  VEHICLE_BUSY: "That vehicle is on another charter or a scheduled trip in this window.",
  DRIVER_BUSY: "That driver is on another charter or a scheduled trip in this window.",
  WRONG_VEHICLE_TYPE: "Choose a vehicle of the type the customer hired.",
  BAD_STATUS: "This charter can't take a crew any more.",
  BAD_STEP: "This charter can't move to that step (a charter is completed only after pickup).",
};

const explain = (message: string) => Object.entries(MESSAGES).find(([k]) => message.includes(k))?.[1];

export async function assignCharter(charterId: string, _prev: CharterActionState, formData: FormData): Promise<CharterActionState> {
  await requireOperator("/operator/charters");
  const vehicleId = String(formData.get("vehicleId") ?? "");
  const driverId = String(formData.get("driverId") ?? "");
  if (!isUuid(charterId)) return { error: "This charter no longer exists." };
  if (!isUuid(vehicleId) || !isUuid(driverId)) return { error: "Choose a vehicle and a driver." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_charter", { p_charter_id: charterId, p_vehicle_id: vehicleId, p_driver_id: driverId });
  if (error) {
    const known = explain(error.message);
    if (!known) console.error("assign_charter failed:", error.code, error.message);
    return { error: known ?? "We couldn't assign this crew. Please try again." };
  }
  const origin = await siteOrigin();
  after(() => sendCharterEmail(charterId, "assigned", origin).catch((e) => console.error("charter crew email failed:", (e as Error).message)));
  refresh();
  return { done: "assigned" };
}

export async function setCharterStatus(charterId: string, status: "completed" | "cancelled"): Promise<CharterActionState> {
  await requireOperator("/operator/charters");
  if (!isUuid(charterId)) return { error: "This charter no longer exists." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_charter_status", { p_charter_id: charterId, p_status: status });
  if (error) {
    const known = explain(error.message);
    if (!known) console.error("set_charter_status failed:", error.code, error.message);
    return { error: known ?? "We couldn't update this charter. Please try again." };
  }
  refresh();
  return { done: status };
}
